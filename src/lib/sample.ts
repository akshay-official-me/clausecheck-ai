import type { Rule } from "./types";

export const SAMPLE_TITLE = "Master Subscription Agreement: Cloudvane Systems Ltd and Northfield Dental Group";

/** Fictional vendor paper written for this demo. No real company or person. */
export const SAMPLE_CONTRACT = `1. Definitions
"Services" means the Cloudvane PracticeFlow scheduling and patient-records platform described in Order Form 1. "Customer Data" means data entered into the Services by or for Customer. "Security Incident" means unauthorized access to Customer Data held by Vendor.

2. Term and Renewal
This Agreement starts on the Effective Date and continues for an initial term of twenty-four (24) months. It will automatically renew for successive twelve (12) month terms unless either party gives written notice of non-renewal at least ninety (90) days before the end of the then-current term.

3. Fees and Payment
Fees are set out in the Order Form and are invoiced annually in advance. Fees are non-refundable. Undisputed invoices are payable within thirty (30) days; overdue amounts accrue interest at 1.5% per month. Vendor may increase the Fees on each renewal by up to seven percent (7%).

4. Service Levels
Vendor targets 99.5% monthly availability of the Services, excluding scheduled maintenance. If availability falls below target, Customer's sole remedy is a service credit capped at five percent (5%) of the monthly Fees.

5. Data Protection and Security
Vendor will maintain commercially reasonable security measures and will notify Customer of a confirmed Security Incident without undue delay. Vendor processes personal data only on Customer's documented instructions.

6. Ownership of Content and Licenses
Customer retains all rights in Customer Data. Customer grants Vendor a limited, non-exclusive license to process Customer Data solely to provide the Services.

7. Confidentiality
Each party will protect the other's Confidential Information with at least reasonable care and use it only to perform this Agreement. These obligations continue for five (5) years after the Agreement ends.

8. Indemnification
Customer shall indemnify, defend and hold harmless Vendor against any third-party claim arising from Customer's use of the Services. Vendor provides no corresponding indemnity.

9. Limitation of Liability
To the maximum extent permitted by law, Vendor's total aggregate liability under this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim. Vendor is not liable for loss of data or indirect loss.

10. Termination
Either party may terminate for material breach that remains uncured thirty (30) days after written notice. Vendor may also terminate for convenience on thirty (30) days' notice. On termination Customer is not entitled to a refund of prepaid Fees.

11. Assignment
Vendor may assign this Agreement without Customer's consent, including to an acquirer of its business. Customer may not assign this Agreement without Vendor's prior written consent.

12. Governing Law and Disputes
This Agreement is governed by the laws of the State of Delaware. Each party submits to the exclusive jurisdiction of the courts located in Wilmington, Delaware.

13. Notices and General
Notices must be in writing and sent to the addresses in the Order Form. This Agreement, with its Order Form, is the entire agreement between the parties.`;

const R = (id: string, topic: string, applies: string[], high: string[], medium: string[], ok: string[], standard: string, risk: string, fallback: string): Rule =>
  ({ id, topic, enabled: true, applies, high, medium, ok, standard, risk, fallback });

/** Sample playbook for a small practice buying software. Editable in the app. */
export const SAMPLE_PLAYBOOK: Rule[] = [
  R("term", "Term and auto-renewal", ["term", "renew", "renewal", "renews"], ["at least ninety (90) days", "at least 90 days"], ["automatically renew"], ["thirty (30) days before", "no automatic renewal"],
    "Initial term of 12 months or less. Auto-renewal only with a notice window of 30 days or less.",
    "A long notice window locks the customer into another full term if one date is missed.",
    "This Agreement renews for successive twelve (12) month terms unless either party gives written notice of non-renewal at least thirty (30) days before the end of the then-current term. Vendor will send a renewal reminder at least sixty (60) days before the end of each term."),
  R("fees", "Fees, refunds and price increases", ["fees", "fee", "invoice", "invoiced", "payable", "payment"], ["increase the fees at any time", "by any amount"], ["non-refundable", "per month", "up to seven percent"], ["not exceed the lower of", "cpi"],
    "Net 30 or longer. Renewal increases capped at CPI or 3%. Prepaid fees refunded if the vendor is in breach.",
    "Non-refundable prepayment and open-ended increases move cost risk onto the customer.",
    "Renewal increases will not exceed the lower of three percent (3%) and the change in CPI over the prior twelve months. If Customer terminates for Vendor's uncured material breach, Vendor will refund prepaid Fees for the remaining term."),
  R("sla", "Service levels and credits", ["availability", "uptime", "service levels", "service level", "service credit", "service credits"], ["no guarantee of availability"], ["sole remedy", "capped at five percent"], ["service credits are not"],
    "99.9% monthly availability. Credits scale with downtime and are not the only remedy.",
    "A low target with credits as the only remedy leaves the customer with little recourse for outages.",
    "Vendor will provide 99.9% monthly availability. Service credits are not Customer's sole remedy, and Customer may terminate without penalty if availability falls below 99.0% in any two months of a rolling six-month period."),
  R("data", "Data protection and breach notice", ["personal data", "security incident", "data protection", "security measures"], ["may use customer data for its own purposes", "no obligation to notify"], ["commercially reasonable", "without undue delay"], ["within seventy-two (72) hours", "within 72 hours"],
    "Breach notice within 72 hours, named security standard, deletion or return of data on exit.",
    "Vague notice timing can put a regulated practice in breach of its own reporting duties.",
    "Vendor will notify Customer of any Security Incident within seventy-two (72) hours of becoming aware of it, maintain controls aligned to ISO 27001 or SOC 2 Type II, and delete or return Customer Data within thirty (30) days after termination."),
  R("ip", "Ownership and licenses", ["ownership", "licence", "licences", "license", "licenses", "intellectual property", "retains all rights"], ["perpetual, irrevocable", "assigns to vendor", "vendor owns all"], [], ["retains all rights", "solely to provide the services"],
    "Customer owns its data. The vendor's license is limited to providing the service.",
    "A broad license lets the vendor reuse customer data for its own purposes.",
    "Vendor acquires no rights in Customer Data other than a limited license to process it solely to provide the Services to Customer."),
  R("conf", "Confidentiality", ["confidential", "confidentiality"], ["customer shall keep"], ["one (1) year", "two (2) years"], ["each party", "mutual"],
    "Mutual, three to five years, trade secrets protected while they stay secret.",
    "One-way or short confidentiality leaves sensitive information exposed.",
    "Each party's confidentiality obligations continue for five (5) years after termination, and for trade secrets for as long as they remain trade secrets."),
  R("indem", "Indemnification", ["indemnify", "indemnity", "indemnification", "hold harmless"], ["customer shall indemnify", "no corresponding indemnity"], [], ["each party shall indemnify", "vendor shall indemnify"],
    "Mutual indemnities. Vendor covers IP infringement and breaches it causes.",
    "A one-way indemnity makes the customer insure the vendor's own service.",
    "Each party shall indemnify the other against third-party claims arising from its breach of this Agreement, and Vendor shall indemnify Customer against any claim that the Services infringe intellectual property rights."),
  R("liab", "Limitation of liability", ["liability", "liable"], ["three (3) months", "not liable for loss of data"], ["indirect loss"], ["twelve (12) months", "greater of"],
    "Cap of at least 12 months of fees, with carve-outs for confidentiality, indemnities and gross negligence.",
    "A cap of a few months of fees is worth less than the cost of a single data-loss event.",
    "Each party's total liability is limited to two times the annual Fees paid or payable, except liability for breach of confidentiality, indemnities, or gross negligence, which is not limited."),
  R("termination", "Termination rights", ["terminate", "termination"], ["vendor may also terminate for convenience", "not entitled to a refund"], [], ["customer may terminate for convenience", "refund of prepaid fees"],
    "Same rights for both sides, or none for convenience. Refund of prepaid fees on vendor breach.",
    "Vendor-only exit rights let the vendor walk away from a customer already committed to a long term.",
    "Vendor may not terminate for convenience during the initial term. If Customer terminates for Vendor's uncured material breach, Vendor will refund prepaid Fees covering the period after termination."),
  R("assign", "Assignment and change of control", ["assign", "assignment", "change of control"], ["vendor may assign this agreement without"], [], ["neither party may assign"],
    "Assignment only with consent. A sale of the vendor's business allowed with notice and no loss of service.",
    "A free right to assign can hand patient or client data to an owner the customer never chose.",
    "Neither party may assign this Agreement without the other's prior written consent, not to be unreasonably withheld, except to a successor of substantially all of its business on written notice, provided the successor assumes all obligations."),
  R("law", "Governing law and venue", ["governing law", "governed by", "jurisdiction", "arbitration"], ["binding arbitration", "waives the right to a jury"], ["laws of the state of delaware", "exclusive jurisdiction"], ["laws of england and wales"],
    "The customer's home law and courts, or a neutral venue.",
    "A distant venue makes enforcing the contract slow and expensive for a small customer.",
    "This Agreement is governed by the laws of England and Wales, and each party submits to the non-exclusive jurisdiction of the courts of England and Wales."),
];
