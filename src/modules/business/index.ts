import { BriefcaseIcon } from "@phosphor-icons/react/ssr";
import type { ModuleManifest } from "../types";

// Accounting and business, from two course packs: accountancy and business. They share a
// module since each module has a color of its own, and there are only eight.
export const business: ModuleManifest = {
  id: "business",
  name: "module.business",
  about: "module.businessAbout",
  color: "red",
  Icon: BriefcaseIcon,
  formats: [
    "journal-entries",
    "accounting-worksheet",
    "financial-statements",
    "accounting-case-analysis",
    "income-tax-computation",
    "business-case-analysis",
    "marketing-plan",
    "feasibility-plan",
    "practicum-report",
    // For work after school. Added on the School to work page.
    "bank-reconciliation",
    "audit-memo",
    "work-report",
    "business-proposal",
    "meeting-minutes",
    "client-email",
  ],
};
