import { sha256Hex, type LockRule, type Plane } from "./factory";

const CF_API = "https://api.cloudflare.com/client/v4";

/** Cloudflare API client for the CIVITAS LLC account, where the VLT buckets and tenant D1s live. */
export function cloudflarePlane(accountId: string, token: string, fetcher: typeof fetch = fetch): Plane {
  const base = `${CF_API}/accounts/${accountId}`;
  const auth = { authorization: `Bearer ${token}` };
  const object = (bucket: string, key: string) => `${base}/r2/buckets/${bucket}/objects/${encodeURIComponent(key)}`;
  return {
    async putObject(bucket, key, bytes) {
      const res = await fetcher(object(bucket, key), { method: "PUT", headers: { ...auth, "content-type": "application/json" }, body: bytes });
      await res.body?.cancel();
      return res.ok;
    },
    async objectSha256(bucket, key) {
      const res = await fetcher(object(bucket, key), { headers: auth });
      if (!res.ok) {
        await res.body?.cancel();
        return null;
      }
      return sha256Hex(new Uint8Array(await res.arrayBuffer()));
    },
    async query(dbId, sql, params) {
      const res = await fetcher(`${base}/d1/database/${dbId}/query`, {
        method: "POST",
        headers: { ...auth, "content-type": "application/json" },
        body: JSON.stringify({ sql, params }),
      });
      const body = (await res.json().catch(() => null)) as { success?: boolean } | null;
      return res.ok && body?.success === true;
    },
    async setLock(bucket: string, rules: LockRule[]) {
      const res = await fetcher(`${base}/r2/buckets/${bucket}/lock`, {
        method: "PUT",
        headers: { ...auth, "content-type": "application/json" },
        body: JSON.stringify({ rules }),
      });
      await res.body?.cancel();
      return res.ok;
    },
    async dbIdByName(name) {
      const res = await fetcher(`${base}/d1/database?name=${encodeURIComponent(name)}`, { headers: auth });
      if (!res.ok) {
        await res.body?.cancel();
        return null;
      }
      const body = (await res.json()) as { result?: { name: string; uuid: string }[] };
      return body.result?.find((d) => d.name === name)?.uuid ?? null;
    },
  };
}
