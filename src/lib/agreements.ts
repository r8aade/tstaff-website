import { prisma } from "@/lib/prisma";

// Agreements signed in the portals. Staff sign theirs in the app (/app), clients sign theirs
// in the client portal (/dashboard). Body format: plain text, "## " starts a heading,
// a blank line starts a new paragraph. Admins can edit the text at /admin/agreements.
// These defaults are a starting point, not legal advice: have a lawyer review them.

/** Staff (employee) agreements. */
export type EmployeeAgreementKey = "contractor" | "nda" | "handbook";
/** Client agreements. */
export type ClientAgreementKey = "msa" | "billing";
export type AgreementKey = EmployeeAgreementKey | ClientAgreementKey;

export const AGREEMENT_KEYS: EmployeeAgreementKey[] = ["contractor", "nda", "handbook"];
export const CLIENT_AGREEMENT_KEYS: ClientAgreementKey[] = ["msa", "billing"];

/** Which onboarding step each staff agreement checks off (matched by the step's label). */
export const AGREEMENT_STEP_LABEL: Record<EmployeeAgreementKey, string> = {
  contractor: "Contractor agreement signed",
  nda: "NDA signed",
  handbook: "Staff handbook signed"
};

export function agreementForLabel(label: string): EmployeeAgreementKey | null {
  const k = AGREEMENT_KEYS.find((key) => AGREEMENT_STEP_LABEL[key].toLowerCase() === label.trim().toLowerCase());
  return k ?? null;
}

export const DEFAULT_AGREEMENTS: Record<AgreementKey, { title: string; body: string }> = {
  handbook: {
    title: "Talnt Staff Handbook",
    body: `This handbook explains how Talnt Staff work with Talnt and with our clients. By signing, you confirm you have read it and will follow it. It is part of your Independent Contractor Agreement with Talnt Staffing LLC ("Talnt").

## 1. Why we are here
Our clients hire Talnt to save them time. Every task you do well, without being chased, is time back for a busy business owner. That is the job.

## 2. Respond fast
When Talnt or a client calls or messages you during your scheduled hours, reply within 15 minutes, even if it is only to say you are on it. When Talnt contacts you about a new client, reply the same day.

## 3. Ask questions
If something is unclear, ask before you start, not after you finish. It is always better to check than to guess. Write down the answer so you do not need to ask twice.

## 4. Keep your commitments
Start on time, every time. If you will be late or cannot work, tell Talnt and your client as early as possible, before your shift starts. Request time off in the Talnt app and wait for approval.

## 5. Get to know your client
Learn how your client's business works, what they sell, who their customers are, and how they like to communicate. Agree with them how and when you will send updates, and stick to it.

## 6. Set honest expectations
Be honest about what you can do well and what you are still learning. Never say a task is done if it is not. If you make a mistake, tell your client and Talnt right away and fix it.

## 7. Careful first, then fast
Accuracy matters more than speed. Check your work before you send it, use the client's checklists, and follow their steps. Speed comes with practice.

## 8. Follow the client's steps
Use your client's written procedures (SOPs), tools, and templates. If a task has no written steps, write them down as you learn it and share them with your client. Good notes make you hard to replace.

## 9. Track your time honestly
Clock in when you start, clock out when you stop, and record every break in the Talnt time clock. Only record time you actually worked for the client. Your client can see your hours.

## 10. Keep work and personal separate
Use a separate user account on your computer for work, and keep personal apps, chats, and browsing out of your working hours. Never save client files or passwords to personal accounts or devices unless the client allows it.

## 11. Protect client data and logins
Keep every password private, use the password manager your client gives you, and never share a login. Report anything that looks like a security problem, such as a strange login request, to your client and Talnt right away.

## 12. Your workspace
Keep your computer, internet, and headset in working order, and have a backup plan for power or internet outages. Work from a quiet place. If something stops you from working, tell Talnt and your client immediately.

## 13. Get help
Talnt is here to help you succeed. If you are stuck, unsure, or having a problem with a client, contact Talnt. Do not wait until it becomes a big problem.

## 14. Keep learning
Clients' needs change, so keep improving your skills and learning the tools you use. Ask Talnt about training.

## 15. Electronic signature
You agree to sign this handbook electronically. An electronic signature has the same effect as a signature on paper.`
  },
  msa: {
    title: "Client Master Service Agreement",
    body: `This Master Service Agreement ("Agreement") is between Talnt Staffing LLC, a Texas limited liability company ("Talnt"), and the business signing below ("Client"). It starts on the date Client signs.

## 1. The service
Talnt provides remote staff ("Talnt Staff") who work for Client on the tasks Client assigns, such as admin, back-office, customer service, sales support, design, and technical support. The people, roles, schedules, and hourly rates are agreed in writing, by email or in the Talnt client portal. Client can add, change, or remove people the same way.

## 2. Talnt Staff
Talnt Staff are contractors of Talnt, not employees of Client. Talnt recruits, onboards, and pays them, has each one sign a contractor agreement and a non-disclosure agreement, and keeps their time records. Client directs their day-to-day work.

## 3. Rates and hours
Client pays the agreed hourly rate for each person, for hours actually worked. Hours are recorded in the Talnt time clock and approved by Talnt. Client can see who is working and the hours recorded in the Talnt client portal at any time. There is no setup fee and no monthly platform fee. Talnt will give Client at least 30 days' written notice before changing a rate.

## 4. Billing and payment
Talnt bills Client for hours worked, at least once a month. Payment is due within 7 days of the bill, by card or bank payment through the Talnt client portal. The full billing terms are in the Talnt Billing and Cancellation Policy, which is part of this Agreement.

## 5. Late payment
If a balance is more than 14 days overdue, Talnt may pause the service after telling Client by email. Talnt restarts the service when the balance is paid.

## 6. Client's part
Client will:
- give Talnt Staff the accounts, tools, instructions, and training they need for the work;
- give access only to the systems and data the work needs, and remove access when a person stops working for Client;
- not ask Talnt Staff to do anything illegal, unsafe, or against the rules of the platforms Client uses;
- tell Talnt promptly about any problem with a person's work or conduct.

## 7. Replacing a person
Client can ask Talnt to replace a person at any time. Talnt will work to find a suitable replacement as quickly as it can.

## 8. Confidentiality
Each side will keep private the other side's non-public information, including customer lists, prices, passwords, systems, and business plans, and use it only for this Agreement. This duty continues after this Agreement ends.

## 9. Client data and work product
Client's data stays Client's. Talnt Staff use it only for Client's work and follow Client's reasonable privacy and security rules. Everything Talnt Staff create for Client belongs to Client once it has been paid for.

## 10. No hiring Talnt Staff directly
While this Agreement is in effect and for 12 months after a person's last day working for Client, Client will not hire or engage that person directly, or through another company, unless Talnt agrees in writing. Talnt invests in recruiting, training, and managing its staff, and this protects that investment.

## 11. Ending this Agreement
Either side can end this Agreement, or remove one person from Client's work, with 14 days' written notice. Email counts as written notice. Client pays for hours worked up to the end date. Talnt can end this Agreement right away if Client does not pay, or asks Talnt Staff to do something illegal.

## 12. Limit of liability
Neither side is responsible to the other for lost profits or other indirect losses. Talnt's total liability under this Agreement is limited to the fees Client paid Talnt in the 3 months before the claim. Client is responsible for its own business decisions and for checking the work it relies on.

## 13. Law
Texas law governs this Agreement, and any dispute will be decided in the courts of Texas.

## 14. Whole agreement
This Agreement and the Talnt Billing and Cancellation Policy are the whole agreement between Talnt and Client about this service. Changes must be in writing. If any part cannot be enforced, the rest still applies.

## 15. Electronic signature
Client agrees to sign this Agreement electronically. An electronic signature has the same effect as a signature on paper. The person signing confirms they are authorized to sign for Client.`
  },
  billing: {
    title: "Billing and Cancellation Policy",
    body: `This policy is part of the Client Master Service Agreement between Talnt Staffing LLC ("Talnt") and Client.

## 1. You pay for hours worked
Talnt bills by the hour, only for hours your Talnt Staff actually work. There is no setup fee, no monthly platform fee, and no long-term contract.

## 2. How hours are recorded
Talnt Staff clock in and out, and record breaks, in the Talnt time clock. Talnt reviews and approves the hours. You can see who is working and the hours recorded in the Talnt client portal at any time.

## 3. Billing and payment
Talnt bills at least once a month. Payment is due within 7 days of the bill, by card or bank payment through the Talnt client portal. If a balance is more than 14 days overdue, Talnt may pause the service after telling you by email.

## 4. Questions about hours
If you think any hours on a bill are wrong, tell Talnt in writing within 7 days of the bill. Talnt will check the time records and credit any hours billed by mistake. Hours not questioned within 7 days are final.

## 5. Refunds
Because you pay only for hours worked, there are no prepaid hours to refund. If Talnt confirms you were charged by mistake, Talnt credits your account or refunds the payment method you used, within 10 business days.

## 6. Cancelling
You can cancel the service, or remove one person, with 14 days' written notice. Email to hire@talntstaffing.com counts as written notice. You pay for the hours worked during the notice period. If you ask for the work to stop before the 14 days are up, you pay for the scheduled hours for the rest of the notice period.

## 7. Changing hours or rates
You can ask to change a person's schedule at any time, and Talnt will confirm the change in writing. Talnt will give you at least 30 days' written notice before changing a rate.`
  },
  contractor: {
    title: "Independent Contractor Agreement",
    body: `This Independent Contractor Agreement ("Agreement") is between Talnt Staffing LLC ("Talnt") and the person signing below ("Contractor"). It starts on the date Contractor signs.

## 1. The work
Talnt places Contractor with Talnt's clients to do remote work such as admin, back-office, customer service, sales support, and technical support. Talnt will tell Contractor which client or clients they are working for, their schedule, and who to report to. Contractor does the work personally and will not hand any of it to another person.

## 2. Independent contractor
Contractor is an independent contractor, not an employee of Talnt or of any client. Contractor is responsible for their own taxes, government contributions, and registrations in the country where they live and work, unless the law requires otherwise.

## 3. Pay
Talnt pays Contractor the hourly rate Talnt confirms in writing, for hours that are recorded in the Talnt time clock and approved by Talnt. Talnt pays on its regular pay schedule using the payment method set up with Contractor. Talnt does not pay for time that is not recorded, or that is outside the agreed schedule unless Talnt or the client approved it in advance.

## 4. Time records
Contractor must clock in when they start work, clock out when they stop, and record breaks, all in the Talnt time clock. Time entries must be honest and accurate. Coming in late and staying late to make up the time is not allowed unless approved in advance. Entering time that was not worked is a serious breach of this Agreement and can lead to non-payment of those hours and ending this Agreement.

## 5. Equipment and workspace
Contractor provides their own computer, reliable internet, a headset, and a quiet place to work, and keeps them in good working order. Contractor must tell Talnt right away if a power, internet, or equipment problem stops them from working.

## 6. Time off
Vacation and sick time follow Talnt's time off policy as shown in the Talnt app. Contractor must request time off in the app and wait for approval, except for sudden illness, which must be reported as soon as possible.

## 7. Confidentiality
Contractor will keep private all non-public information about Talnt, its clients, and their customers, including customer lists, prices, passwords, systems, and business plans. This duty continues after this Agreement ends. Contractor also agrees to the separate Talnt Non-Disclosure Agreement.

## 8. Work product
Everything Contractor creates while working for Talnt or a Talnt client, including documents, data, designs, code, content, and lists, belongs to Talnt or the client as Talnt directs. Contractor assigns all rights in that work to Talnt and will sign any papers needed to confirm this.

## 9. Client accounts and data
Contractor will use client systems and accounts only for the assigned work, will not share login details, and will not copy, download, or keep client data on personal devices or accounts unless the client allows it. Contractor will return or delete all client and Talnt data when asked and when this Agreement ends.

## 10. Other work and authority
Contractor may do other work outside their scheduled hours, but not during them, and not for a competitor of a client they are placed with unless Talnt agrees in writing. Contractor cannot sign contracts, make purchases, or make promises for Talnt or a client unless Talnt or the client asks them to in writing.

## 11. No poaching
While this Agreement is in effect and for 12 months after it ends, Contractor will not work directly or through another company for any Talnt client they were placed with, and will not try to take Talnt clients or staff away from Talnt, unless Talnt agrees in writing.

## 12. Ending this Agreement
Either side can end this Agreement with 14 days' written notice. Talnt can end it right away for serious misconduct, including false time entries, sharing confidential information, or misuse of client systems. Talnt will pay for approved hours worked up to the end date.

## 13. Whole agreement
This Agreement, the Non-Disclosure Agreement, the Talnt Staff Handbook, and Talnt's written policies are the whole agreement between Talnt and Contractor about this work. Changes must be in writing. If any part of this Agreement cannot be enforced, the rest still applies.

## 14. Electronic signature
Contractor agrees to sign this Agreement electronically. An electronic signature has the same effect as a signature on paper.`
  },
  nda: {
    title: "Non-Disclosure Agreement",
    body: `This Non-Disclosure Agreement ("NDA") is between Talnt Staffing LLC ("Talnt") and the person signing below ("Recipient"). It starts on the date Recipient signs.

## 1. Confidential information
"Confidential Information" means any non-public information Recipient sees or learns while working with Talnt or a Talnt client. This includes business plans, prices and rates, customer and supplier lists, customer personal data, financial information, passwords and login details, systems and software, processes, and anything marked or clearly meant to be private.

## 2. What is not confidential
Information is not confidential if it is already public through no fault of Recipient, if Recipient already knew it before working with Talnt, or if Recipient received it lawfully from someone else with no duty to keep it private.

## 3. Recipient's promises
Recipient will:
- use Confidential Information only to do their assigned work;
- not share it with anyone except people at Talnt or the client who need it for the work;
- not copy, photograph, download, or forward it to personal email, devices, or accounts unless the work requires it and the client allows it;
- keep passwords and logins private and never share them;
- tell Talnt right away if they think Confidential Information was lost, shared, or misused.

## 4. Customer personal data
Recipient will handle customer personal data with care, follow the client's privacy rules, and follow data privacy laws that apply, such as the Philippine Data Privacy Act where it applies.

## 5. When the law requires sharing
If a court or government agency legally requires Recipient to share Confidential Information, Recipient will tell Talnt first (if allowed) and share only what is required.

## 6. Returning information
When asked, and when the work ends, Recipient will return or delete all Confidential Information and copies, and confirm this in writing if Talnt asks.

## 7. How long this lasts
This NDA continues after Recipient stops working with Talnt. Recipient's duties last for 5 years after the work ends, and for trade secrets and customer personal data, for as long as the information stays confidential.

## 8. Breach
If Recipient breaks this NDA, Talnt may end the working relationship right away and may seek any remedy the law allows, including a court order to stop the misuse.

## 9. Electronic signature
Recipient agrees to sign this NDA electronically. An electronic signature has the same effect as a signature on paper.`
  }
};

export type Agreement = { key: AgreementKey; title: string; body: string; version: number; updatedAt: Date | null };

/** A staff agreement key (what employees can sign in the app). */
export function isAgreementKey(k: string): k is EmployeeAgreementKey {
  return (AGREEMENT_KEYS as string[]).includes(k);
}

/** A client agreement key (what clients can sign in the client portal). */
export function isClientAgreementKey(k: string): k is ClientAgreementKey {
  return (CLIENT_AGREEMENT_KEYS as string[]).includes(k);
}

/** Any agreement key, staff or client (for admin editing). */
export function isAnyAgreementKey(k: string): k is AgreementKey {
  return isAgreementKey(k) || isClientAgreementKey(k);
}

/** Current text for an agreement: the admin-edited version, or the default. */
export async function getAgreement(key: AgreementKey): Promise<Agreement> {
  const row = await prisma.agreementTemplate.findUnique({ where: { key } });
  if (row) return { key, title: row.title, body: row.body, version: row.version, updatedAt: row.updatedAt };
  return { key, ...DEFAULT_AGREEMENTS[key], version: 1, updatedAt: null };
}

export { parseBody, type Block } from "@/lib/agreementText";
