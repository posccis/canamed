using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canamed.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPrenatalVaccinationModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "vaccine_catalog",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    official_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    display_name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    acronym = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    prevented_diseases = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    category = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    pregnancy_classification = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    display_order = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vaccine_catalog", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vaccine_record_audits",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    clinic_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_vaccine_record_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_vaccine_dose_id = table.Column<Guid>(type: "uuid", nullable: true),
                    action = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor_type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    actor_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    actor_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    professional_registration = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    justification = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    previous_state_json = table.Column<string>(type: "jsonb", nullable: true),
                    new_state_json = table.Column<string>(type: "jsonb", nullable: true),
                    occurred_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vaccine_record_audits", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "patient_vaccine_records",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    clinic_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_id = table.Column<Guid>(type: "uuid", nullable: false),
                    vaccine_catalog_id = table.Column<Guid>(type: "uuid", nullable: false),
                    marked_not_applicable = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    not_applicable_justification = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    not_applicable_by_professional_id = table.Column<Guid>(type: "uuid", nullable: true),
                    not_applicable_by_professional_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    not_applicable_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_patient_vaccine_records", x => x.id);
                    table.ForeignKey(
                        name: "FK_patient_vaccine_records_vaccine_catalog_vaccine_catalog_id",
                        column: x => x.vaccine_catalog_id,
                        principalTable: "vaccine_catalog",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vaccine_recommendations",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    vaccine_catalog_id = table.Column<Guid>(type: "uuid", nullable: false),
                    calendar_version = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    source = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    recommended_scheme = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    recommended_doses_count = table.Column<int>(type: "integer", nullable: true),
                    min_gestational_week = table.Column<int>(type: "integer", nullable: true),
                    max_gestational_week = table.Column<int>(type: "integer", nullable: true),
                    interval_days = table.Column<int>(type: "integer", nullable: true),
                    recurrence_rule = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    clinical_guidance = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    effective_from = table.Column<DateOnly>(type: "date", nullable: false),
                    effective_to = table.Column<DateOnly>(type: "date", nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vaccine_recommendations", x => x.id);
                    table.ForeignKey(
                        name: "FK_vaccine_recommendations_vaccine_catalog_vaccine_catalog_id",
                        column: x => x.vaccine_catalog_id,
                        principalTable: "vaccine_catalog",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "patient_vaccine_doses",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_vaccine_record_id = table.Column<Guid>(type: "uuid", nullable: false),
                    clinic_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_id = table.Column<Guid>(type: "uuid", nullable: false),
                    medical_record_id = table.Column<Guid>(type: "uuid", nullable: true),
                    dose_number = table.Column<int>(type: "integer", nullable: false),
                    dose_label = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    application_date = table.Column<DateOnly>(type: "date", nullable: true),
                    gestational_week_at_application = table.Column<int>(type: "integer", nullable: true),
                    is_pre_pregnancy = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    pregnancy_reference_dum = table.Column<DateOnly>(type: "date", nullable: true),
                    application_site = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    health_unit = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    batch_number = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                    manufacturer = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    notes = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    origin = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    validation_status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    validated_by_professional_id = table.Column<Guid>(type: "uuid", nullable: true),
                    validated_by_professional_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    validated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    validation_notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    correction_reason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    created_by_actor_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    created_by_actor_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_patient_vaccine_doses", x => x.id);
                    table.ForeignKey(
                        name: "FK_patient_vaccine_doses_patient_vaccine_records_patient_vacci~",
                        column: x => x.patient_vaccine_record_id,
                        principalTable: "patient_vaccine_records",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "vaccine_record_attachments",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    clinic_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_id = table.Column<Guid>(type: "uuid", nullable: false),
                    patient_vaccine_dose_id = table.Column<Guid>(type: "uuid", nullable: false),
                    file_name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    content_type = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    file_size_bytes = table.Column<long>(type: "bigint", nullable: false),
                    file_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    storage_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    uploaded_by_actor_type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    uploaded_by_actor_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    uploaded_by_actor_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vaccine_record_attachments", x => x.id);
                    table.ForeignKey(
                        name: "FK_vaccine_record_attachments_patient_vaccine_doses_patient_va~",
                        column: x => x.patient_vaccine_dose_id,
                        principalTable: "patient_vaccine_doses",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_doses_clinic_id_patient_id_application_date",
                table: "patient_vaccine_doses",
                columns: new[] { "clinic_id", "patient_id", "application_date" });

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_doses_clinic_id_validation_status",
                table: "patient_vaccine_doses",
                columns: new[] { "clinic_id", "validation_status" });

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_doses_medical_record_id",
                table: "patient_vaccine_doses",
                column: "medical_record_id");

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_doses_patient_vaccine_record_id",
                table: "patient_vaccine_doses",
                column: "patient_vaccine_record_id");

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_records_clinic_id_patient_id",
                table: "patient_vaccine_records",
                columns: new[] { "clinic_id", "patient_id" });

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_records_clinic_id_patient_id_vaccine_catalo~",
                table: "patient_vaccine_records",
                columns: new[] { "clinic_id", "patient_id", "vaccine_catalog_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_patient_vaccine_records_vaccine_catalog_id",
                table: "patient_vaccine_records",
                column: "vaccine_catalog_id");

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_catalog_code",
                table: "vaccine_catalog",
                column: "code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_catalog_is_active_category_display_order",
                table: "vaccine_catalog",
                columns: new[] { "is_active", "category", "display_order" });

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_recommendations_calendar_version_is_active",
                table: "vaccine_recommendations",
                columns: new[] { "calendar_version", "is_active" });

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_recommendations_vaccine_catalog_id_is_active_effect~",
                table: "vaccine_recommendations",
                columns: new[] { "vaccine_catalog_id", "is_active", "effective_from" });

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_record_attachments_clinic_id_patient_id",
                table: "vaccine_record_attachments",
                columns: new[] { "clinic_id", "patient_id" });

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_record_attachments_patient_vaccine_dose_id",
                table: "vaccine_record_attachments",
                column: "patient_vaccine_dose_id");

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_record_audits_clinic_id_patient_id_occurred_at",
                table: "vaccine_record_audits",
                columns: new[] { "clinic_id", "patient_id", "occurred_at" });

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_record_audits_patient_vaccine_dose_id",
                table: "vaccine_record_audits",
                column: "patient_vaccine_dose_id");

            migrationBuilder.CreateIndex(
                name: "IX_vaccine_record_audits_patient_vaccine_record_id",
                table: "vaccine_record_audits",
                column: "patient_vaccine_record_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "vaccine_recommendations");

            migrationBuilder.DropTable(
                name: "vaccine_record_attachments");

            migrationBuilder.DropTable(
                name: "vaccine_record_audits");

            migrationBuilder.DropTable(
                name: "patient_vaccine_doses");

            migrationBuilder.DropTable(
                name: "patient_vaccine_records");

            migrationBuilder.DropTable(
                name: "vaccine_catalog");
        }
    }
}
