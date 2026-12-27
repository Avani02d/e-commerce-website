import { buildQuery, fetchBlob, request } from "./api.js";

const auth = (token) => ({ Authorization: `Bearer ${token}` });

/** Requests made as the signed-in administrator. The server checks the role on every one of them. */
export const adminApi = (token) => ({
  token,
  get: (path, params) => request(`${path}${buildQuery(params)}`, { headers: auth(token) }),
  send: (method, path, body) => request(path, { method, headers: auth(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
  async download(path, params, filename) {
    const url = URL.createObjectURL(await fetchBlob(`${path}${buildQuery(params)}`, token));
    const link = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
});
