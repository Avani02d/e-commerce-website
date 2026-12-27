const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" ? `${window.location.origin}/api` : "http://localhost:5000/api");

async function request(path, options = {}) {
  const { headers, ...rest } = options;
  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: { "Content-Type": "application/json", ...headers }
  });
  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {};
    }
  }
  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong");
    error.status = response.status;
    throw error;
  }
  return data;
}

export const authApi = {
  providers: () => request("/auth/providers"),
  register: (payload) => request("/auth/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload) => request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
  resetPassword: (token, password) =>
    request("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) }),
  googleSignIn: (idToken) => request("/auth/google", { method: "POST", body: JSON.stringify({ idToken }) }),
  linkGoogle: (token, idToken) =>
    request("/auth/link/google", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ idToken })
    }),
  me: (token) => request("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
};

export const cartApi = {
  get: (token) => request("/cart", { headers: { Authorization: `Bearer ${token}` } }),
  add: (token, productId, quantity = 1) =>
    request("/cart/items", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ productId, quantity })
    }),
  update: (token, productId, quantity) =>
    request(`/cart/items/${productId}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ quantity })
    }),
  remove: (token, productId) =>
    request(`/cart/items/${productId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }),
  clear: (token) => request("/cart", { method: "DELETE", headers: { Authorization: `Bearer ${token}` } })
};

export const askAI = (message, history = []) =>
  request("/ai", { method: "POST", body: JSON.stringify({ message, history }) });

function normalizeProduct(product) {
  return product ? { ...product, id: product.id || product._id } : product;
}

export const productsApi = {
  list: async () => (await request("/products")).map(normalizeProduct),
  search: async ({ q = "", category = "", family = "", inStock = false } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category && category !== "All") params.set("category", category);
    if (family) params.set("family", family);
    if (inStock) params.set("inStock", "true");
    const result = await request(`/products/search?${params.toString()}`);
    return {
      ...result,
      results: (result.results || []).map(normalizeProduct)
    };
  },
  countView: (id) => request(`/products/${id}/view`, { method: "POST" }),
  compare: (productIds) =>
    request("/products/compare", { method: "POST", body: JSON.stringify({ productIds }) }),
  similar: async (id) => (await request(`/products/${id}/similar`)).map(normalizeProduct),
  get: async (id) => normalizeProduct(await request(`/products/${id}`)),
  create: async (token, payload) =>
    normalizeProduct(
      await request("/products", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      })
    ),
  update: async (token, id, payload) =>
    normalizeProduct(
      await request(`/products/${id}`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      })
    ),
  remove: (token, id) =>
    request(`/products/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } })
};

export const recommendationsApi = {
  get: async (token, recentIds = []) => {
    const query = recentIds.length ? `?recentIds=${encodeURIComponent(recentIds.join(","))}` : "";
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const data = await request(`/recommendations${query}`, { headers });
    return {
      ...data,
      recommendedForYou: (data.recommendedForYou || []).map(normalizeProduct),
      recentlyViewed: (data.recentlyViewed || []).map(normalizeProduct),
      popular: (data.popular || []).map(normalizeProduct),
      youMayAlsoLike: (data.youMayAlsoLike || []).map(normalizeProduct)
    };
  },
  recordView: (token, productId) =>
    request("/recommendations/views", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ productId })
    }),
  clearRecent: (token) =>
    request("/recommendations/recent", {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    })
};

export const reviewsApi = {
  list: (productId, { sort = "newest", rating = "all", page = 1 } = {}) => {
    const params = new URLSearchParams({ sort, page: String(page) });
    if (rating && rating !== "all") params.set("rating", String(rating));
    return request(`/products/${productId}/reviews?${params.toString()}`);
  },
  create: (token, productId, payload) =>
    request(`/products/${productId}/reviews`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    }),
  update: (token, id, payload) =>
    request(`/reviews/${id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    }),
  remove: (token, id) =>
    request(`/reviews/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` }
    }),
  mine: (token) => request("/reviews/mine", { headers: { Authorization: `Bearer ${token}` } }),
  adminList: (token) => request("/reviews/admin", { headers: { Authorization: `Bearer ${token}` } }),
  moderate: (token, id, status) =>
    request(`/reviews/admin/${id}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    })
};

export const couponsApi = {
  validate: (token, code, items) =>
    request("/coupons/validate", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code, items })
    }),
  adminList: (token) => request("/coupons/admin", { headers: { Authorization: `Bearer ${token}` } }),
  create: (token, payload) =>
    request("/coupons/admin", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    }),
  update: (token, id, payload) =>
    request(`/coupons/admin/${id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    }),
  toggle: (token, id, isActive) =>
    request(`/coupons/admin/${id}/toggle`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(typeof isActive === "boolean" ? { isActive } : {})
    })
};

export const orderApi = {
  list: (token) => request("/orders", { headers: { Authorization: `Bearer ${token}` } }),
  create: (token, payload) =>
    request("/orders", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    }),
  get: (token, id) => request(`/orders/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
  cancel: (token, id) =>
    request(`/orders/${id}/cancel`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }),
  adminList: (token) => request("/orders/admin", { headers: { Authorization: `Bearer ${token}` } }),
  adminGet: (token, id) => request(`/orders/admin/${id}`, { headers: { Authorization: `Bearer ${token}` } }),
  updateStatus: (token, id, status) =>
    request(`/orders/admin/${id}/status`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status })
    })
};

export const paymentApi = {
  createOrder: (token, orderId) =>
    request("/payments/create-order", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ orderId })
    }),
  verify: (token, payload) =>
    request("/payments/verify", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload)
    })
};

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const str = qs.toString();
  return str ? `?${str}` : "";
}

async function fetchBlob(path, token) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!response.ok) {
    let message = "Download failed";
    try {
      const data = await response.json();
      if (data?.message) message = data.message;
    } catch {
      // keep default
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return response.blob();
}

export const analyticsApi = {
  overview: (token, range = {}) =>
    request(`/admin/analytics/overview${buildQuery(range)}`, { headers: { Authorization: `Bearer ${token}` } }),
  orders: (token, range = {}) =>
    request(`/admin/analytics/orders${buildQuery(range)}`, { headers: { Authorization: `Bearer ${token}` } }),
  products: (token) =>
    request("/admin/analytics/products", { headers: { Authorization: `Bearer ${token}` } }),
  customers: (token, range = {}) =>
    request(`/admin/analytics/customers${buildQuery(range)}`, { headers: { Authorization: `Bearer ${token}` } }),
  coupons: (token) =>
    request("/admin/analytics/coupons", { headers: { Authorization: `Bearer ${token}` } }),
  reviews: (token) =>
    request("/admin/analytics/reviews", { headers: { Authorization: `Bearer ${token}` } }),
  exportCsv: (token, report, range = {}) =>
    fetchBlob(`/admin/analytics/export${buildQuery({ report, ...range })}`, token)
};

export const invoiceApi = {
  download: (token, orderId) => fetchBlob(`/orders/${orderId}/pdf`, token)
};

export const notificationsApi = {
  list: (token, params = {}) =>
    request(`/admin/notifications${buildQuery(params)}`, { headers: { Authorization: `Bearer ${token}` } }),
  preview: (token, id) =>
    request(`/admin/notifications/${id}/preview`, { headers: { Authorization: `Bearer ${token}` } }),
  retry: (token, id) =>
    request(`/admin/notifications/${id}/retry`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }
    })
};

export const uploadsApi = {
  status: (token) => request("/uploads/status", { headers: { Authorization: `Bearer ${token}` } }),
  uploadProductImage: async (token, productId, file, { alt = "", isPrimary = false } = {}) => {
    const response = await fetch(`${API_URL}/uploads/products/${productId}/images`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": file.type || "application/octet-stream",
        "X-Image-Alt": alt,
        "X-Image-Primary": isPrimary ? "true" : "false"
      },
      body: file
    });
    const text = await response.text();
    let data = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = {};
      }
    }
    if (!response.ok) {
      const error = new Error(data.message || "Upload failed");
      error.status = response.status;
      throw error;
    }
    return { ...data, product: normalizeProduct(data.product) };
  },
  setPrimary: async (token, productId, imageId) =>
    normalizeProduct(
      await request(`/uploads/products/${productId}/images/${imageId}/primary`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` }
      })
    ),
  remove: async (token, productId, imageId) =>
    normalizeProduct(
      await request(`/uploads/products/${productId}/images/${imageId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      })
    )
};
