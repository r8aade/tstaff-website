const HUBSPOT_API_BASE = "https://api.hubapi.com";

type LeadProperties = {
  email: string;
  firstname: string;
  lastname: string;
  phone: string;
  business_type: string;
  hours_per_week: string;
  preferred_timezone: string;
  resources_needed: string;
  requirements?: string;
};

export type HubspotUpsertResult = { id: string; isNew: boolean } | undefined;

export async function upsertHubspotContact(properties: LeadProperties): Promise<HubspotUpsertResult> {
  const token = process.env.HUBSPOT_PRIVATE_APP_TOKEN;
  if (!token) return undefined;

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json"
  };

  const searchRes = await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts/search`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      filterGroups: [
        { filters: [{ propertyName: "email", operator: "EQ", value: properties.email }] }
      ],
      limit: 1
    })
  });

  if (!searchRes.ok) {
    throw new Error(`HubSpot contact search failed: ${searchRes.status} ${await searchRes.text()}`);
  }

  const searchData = await searchRes.json();
  const existingId = searchData?.results?.[0]?.id as string | undefined;

  const upsertRes = existingId
    ? await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts/${existingId}`, {
        method: "PATCH",
        headers,
        body: JSON.stringify({ properties })
      })
    : await fetch(`${HUBSPOT_API_BASE}/crm/v3/objects/contacts`, {
        method: "POST",
        headers,
        body: JSON.stringify({ properties })
      });

  if (!upsertRes.ok) {
    throw new Error(`HubSpot contact upsert failed: ${upsertRes.status} ${await upsertRes.text()}`);
  }

  const saved = await upsertRes.json().catch(() => null);
  const id = (saved?.id as string | undefined) ?? existingId;
  return id ? { id, isNew: !existingId } : undefined;
}

/** Link to a contact record in the HubSpot app. */
export function hubspotContactUrl(id: string) {
  const portal = process.env.HUBSPOT_PORTAL_ID ?? "247330748";
  return `https://app.hubspot.com/contacts/${portal}/record/0-1/${id}`;
}
