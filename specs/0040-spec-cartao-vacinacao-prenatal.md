# SPEC-0040: Cartão de Vacinação do Pré-Natal (Portal da Paciente + PEP Médico)

- **Status:** Aprovada para implementação
- **Data:** 2026-12-09
- **Módulos afetados:** `Canamed.Domain`, `Canamed.Application`, `Canamed.Infrastructure`, `Canamed.Api`, `frontend/src/features/medical`, `frontend/src/features/patient`
- **Referência normativa:** Calendário Nacional de Vacinação 2026 e Calendário Técnico Nacional de Vacinação da Gestante (Ministério da Saúde), Lei nº 13.787/2018, LGPD (Lei nº 13.709/2018), CFM e ANVISA RDC nº 657/2022.

---

## 1. Objetivo

Substituir o armazenamento local em `localStorage` do Cartão de Vacinação do Pré-Natal por uma solução completa, persistente no PostgreSQL, auditável, multi-tenant e compartilhada entre o Portal da Paciente e o Prontuário Eletrônico (PEP) da médica.

## 2. Contexto e Diagnóstico da Auditoria

- `PrenatalCardSection.tsx` armazenava vacinas exclusivamente em `localStorage` (`canamed_prenatal_vaccines_${patientId}`), sem sincronização com o backend, sem anexos e sem trilha de auditoria.
- `DigitalPrenatalCardPage.tsx` no Portal da Paciente não exibia vacinas e operava desconectada da API.
- `PrenatalCardPdfGenerator.cs` imprimia uma página estática com checkboxes `[ ]` sem consultar registros reais.
- `patientApi.downloadPrenatalCardPdf` utilizava `apiGet<Blob>` em vez de `apiGetBlob`.

## 3. Modelagem de Domínio e Persistência

### 3.1 Enums Estáveis (`Canamed.Domain/MedicalRecords/VaccinationEnums.cs`)
- `VaccineCategory`: `RoutinePregnant = 1`, `SpecialSituation = 2`, `ContraindicatedInPregnancy = 3`
- `PregnancyVaccineClassification`: `Recommended = 1`, `RiskBenefitEvaluation = 2`, `SpecialClinicalIndication = 3`, `Contraindicated = 4`
- `VaccineRecurrenceRule`: `OncePerLifetimeOrHistory = 1`, `PerPregnancy = 2`, `PerSeason = 3`, `RiskEvaluation = 4`, `Contraindicated = 5`
- `VaccineRecordOrigin`: `PatientReported = 1`, `ProfessionalRecorded = 2`
- `VaccineValidationStatus`: `PendingReview = 1`, `Validated = 2`, `CorrectionRequired = 3`, `NotApplicable = 4`

### 3.2 Entidades
1. `VaccineCatalog` (`vaccine_catalog`): catálogo com código estável (`Code`), `OfficialName`, `DisplayName`, `Acronym`, `Description`, `PreventedDiseases`, `Category`, `PregnancyClassification`, `IsActive`, `DisplayOrder`.
2. `VaccineRecommendation` (`vaccine_recommendations`): recomendações versionadas (`CalendarVersion`, `Source`, `RecommendedScheme`, `RecommendedDosesCount`, `MinGestationalWeek`, `MaxGestationalWeek`, `IntervalDays`, `RecurrenceRule`, `ClinicalGuidance`, `EffectiveFrom`, `EffectiveTo`, `IsActive`).
3. `PatientVaccineRecord` (`patient_vaccine_records`): vínculo `(ClinicId, PatientId, VaccineCatalogId)` com `MarkedNotApplicable`, `NotApplicableJustification`, `NotApplicableByProfessionalId`, `NotApplicableAt`.
4. `PatientVaccineDose` (`patient_vaccine_doses`): cada dose aplicada/informada (`PatientVaccineRecordId`, `ClinicId`, `PatientId`, `MedicalRecordId?`, `DoseNumber`, `DoseLabel`, `ApplicationDate`, `GestationalWeekAtApplication?`, `IsPrePregnancy`, `ApplicationSite`, `HealthUnit`, `BatchNumber`, `Manufacturer`, `Notes`, `Origin`, `ValidationStatus`, `ValidatedByProfessionalId?`, `ValidatedByProfessionalName?`, `ValidatedAt?`, `ValidationNotes`, `CorrectionReason`, `CreatedByActorId`, `CreatedByActorName`, `CreatedAt`, `UpdatedAt`).
5. `VaccineRecordAttachment` (`vaccine_record_attachments`): metadados de comprovantes armazenados via `IFileStorage` (`patients/{patientId}/vaccines/{attachmentId}{ext}`), `FileHash` SHA-256, `ContentType`, `SizeBytes`, `IsActive`.
6. `VaccineRecordAudit` (`vaccine_record_audits`): trilha imutável append-only com `Action`, `ActorType`, `ActorId`, `ActorName`, `ProfessionalRegistration`, `Justification`, `PreviousStateJson`, `NewStateJson`, `OccurredAt`.

### 3.3 Imutabilidade e Segurança
- `PatientVaccineRecord`, `PatientVaccineDose`, `VaccineRecordAttachment` e `VaccineRecordAudit` protegidos contra exclusão física pelo `ImmutableRecordsInterceptor`.
- Isolamento multi-tenant explícito por `ClinicId` em todas as queries.
- Paciente só acessa/edita seus próprios registros derivados da `PatientPortalSession` (`X-Patient-Token`) e nunca pode alterar `ValidationStatus` para `Validated` ou `NotApplicable`.

## 4. Catálogo Inicial (MS 2026)

- **Calendário Nacional da Gestante:** Hepatite B (`HEPATITE_B`), dT (`DT`), Influenza trivalente (`INFLUENZA`), Covid-19 (`COVID_19`), dTpa (`DTPA`, >= 20ª semana), VSR (`VSR`, >= 28ª semana), Febre amarela (`FEBRE_AMARELA`, uso excepcional risco-benefício).
- **Situações Especiais:** Hepatite A (`HEPATITE_A`), Pneumocócicas (`PNEUMOCOCICA`), Meningocócicas conjugadas ACWY/C (`MENINGOCOCICA_ACWY_C`), Raiva pré-exposição (`RAIVA_PRE_EXPOSICAO`).
- **Contraindicadas na Gestação:** Tríplice viral (`TRIPLICE_VIRAL`), Varicela (`VARICELA`), HPV (`HPV`), Dengue (`DENGUE`).

## 5. Critérios de Aceite

1. Paciente e médica compartilham a mesma fonte de dados no PostgreSQL.
2. Paciente registra doses e anexa comprovantes pelo Portal da Paciente; registros nascem como `PendingReview` e `PatientReported`.
3. Médica valida, solicita correção, complementa ou registra novas doses com rastreabilidade completa e auditoria imutável.
4. `PrenatalCardSection.tsx`, `PrenatalCardA4Modal.tsx` e `PrenatalCardPdfGenerator.cs` exibem dados reais do backend.
5. `localStorage` deixa de ser fonte oficial de vacinas, com detecção/migração assistida de dados legados se existirem.
6. Testes unitários, de integração e frontend aprovados.
