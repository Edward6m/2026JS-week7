// ========================================
// 第七週作業：使用第三方套件優化電商系統
// 執行方式：npm install && node homework.js
// ========================================

// 載入環境變數與套件
require("dotenv").config({ path: ".env" });
const dayjs = require("dayjs");
const axios = require("axios");

// API 設定（從 .env 讀取）
const API_PATH = process.env.API_PATH;
const BASE_URL = "https://livejs-api.hexschool.io";
const ADMIN_TOKEN = process.env.API_KEY;

// ========================================
// 任務一：日期處理 - dayjs
// ========================================

/**
 * 1. 將 Unix timestamp 轉換為可讀日期
 * @param {number} timestamp - Unix timestamp（秒）
 * @returns {string} - 格式 'YYYY/MM/DD HH:mm'，例如 '2024/01/01 08:00'
 */
function formatOrderDate(timestamp) {
  // 請實作此函式
  // 提示：dayjs.unix(timestamp).format('YYYY/MM/DD HH:mm')
  return dayjs.unix(timestamp).format("YYYY/MM/DD HH:mm");
}

/**
 * 2. 計算訂單距今幾天
 * @param {number} timestamp - Unix timestamp（秒）
 * @returns {string} - 例如 '3 天前' 或 '今天'
 */
function getDaysAgo(timestamp) {
  // 請實作此函式
  // 提示：
  // 1. 用 dayjs() 取得今天
  // 2. 用 dayjs.unix(timestamp) 取得訂單日期
  // 3. 用 .diff() 計算天數差異
  const today = dayjs().startOf("day"); // 今天零點
  const orderDate = dayjs.unix(timestamp).startOf("day"); // 訂單日期零點

  const diffDays = today.diff(orderDate, "day");

  if (diffDays === 0) {
    return "今天";
  } else if (diffDays === 1) {
    return "昨天";
  } else if (diffDays > 1) {
    return `${diffDays} 天前`;
  } else {
    return "未來日期"; // 如果 timestamp 是未來的
  }
}

/**
 * 3. 判斷訂單是否超過 7 天（可能需要催付款）
 * @param {number} timestamp - Unix timestamp（秒）
 * @returns {boolean} - 超過 7 天回傳 true
 */
function isOrderOverdue(timestamp) {
  // 請實作此函式
  if (typeof timestamp !== "number" || isNaN(timestamp)) {
    console.warn("Timestamp 非法:", timestamp);
    return false; // 非數字 timestamp 或 NaN，視為未逾期
  }

  const today = dayjs().startOf("day"); // 今天零點
  const orderDate = dayjs.unix(timestamp).startOf("day"); // 訂單日期零點

  const diffDays = today.diff(orderDate, "day");
  // 檢查 diffDays 是否為合法數字
  if (isNaN(diffDays)) {
    console.warn("計算天數失敗:", timestamp);
    return false;
  }
  return diffDays > 7;
}

/**
 * 4. 取得本週的訂單
 * @param {Array} orders - 訂單陣列，每筆訂單有 createdAt 欄位
 * @returns {Array} - 篩選出 createdAt 在本週的訂單
 */
function getThisWeekOrders(orders) {
  // 請實作此函式
  // 提示：
  // 1. 用 dayjs().startOf('week') 取得本週開始
  // 2. 用 dayjs().endOf('week') 取得本週結束
  // 3. 用 .isBefore() 和 .isAfter() 判斷
  // 參數檢核
  if (!Array.isArray(orders)) {
    throw new TypeError("orders 必須是陣列");
  }

  const weekStart = dayjs().startOf("week"); // 本週開始
  const weekEnd = dayjs().endOf("week"); // 本週結束

  return orders.filter((order) => {
    const ts = order?.createdAt;

    if (typeof ts !== "number") {
      console.warn("createdAt 必須是 timestamp", order);
      return false;
    }

    //測試資料 createdAt: Math.floor(Date.now() / 1000) 是秒
    // 秒 → 毫秒; dayjs 預設當成 毫秒（milliseconds）
    const createdAt = dayjs(ts * 1000);

    // 判斷是否在本週範圍，包含邊界
    return !createdAt.isBefore(weekStart) && !createdAt.isAfter(weekEnd);
  });
}

// ========================================
// 任務二：資料驗證（原生 JS 實作）
// ========================================

/**
 * 1. 驗證訂單使用者資料
 * @param {Object} data - { name, tel, email, address, payment }
 * @returns {Object} - { isValid: boolean, errors: string[] }
 *
 * 驗證規則：
 * - name: 不可為空
 * - tel: 必須是 09 開頭的 10 位數字
 * - email: 必須包含 @ 符號
 * - address: 不可為空
 * - payment: 必須是 'ATM', 'Credit Card', 'Apple Pay' 其中之一
 */
function validateOrderUser(data) {
  // 請實作此函式
  const errors = [];
  if (!data || typeof data !== "object") {
    return {
      isValid: false,
      errors: ["資料格式錯誤"],
    };
  }

  if (!data.name || data.name.trim() === "") {
    errors.push("姓名不可為空");
  }
  if (!data.tel || !/^09\d{8}$/.test(data.tel)) {
    errors.push("tel必須是 09 開頭的 10 位數字");
  }
  if (!data.email || !data.email.includes("@")) {
    errors.push("Email 格式不正確");
  }
  if (!data.address || data.address.trim() === "") {
    errors.push("address不可為空");
  }
  const validPayments = ["ATM", "Credit Card", "Apple Pay"];
  if (!data.payment || !validPayments.includes(data.payment)) {
    errors.push("必須是 'ATM', 'Credit Card', 'Apple Pay' 其中之一");
  }
  return { isValid: errors.length === 0, errors };
}

/**
 * 2. 驗證購物車數量
 * @param {number} quantity - 數量
 * @returns {Object} - { isValid: boolean, error?: string }
 *
 * 驗證規則：
 * - 必須是正整數
 * - 不可小於 1
 * - 不可大於 99
 */
function validateCartQuantity(quantity) {
  // 請實作此函式
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
    return { isValid: false, error: "數量必須是 1~99 的正整數" };
  }
  return { isValid: true };
}

// ========================================
// 任務三：唯一識別碼（原生 JS 實作）
// ========================================

/**
 * 1. 產生訂單編號
 * @returns {string} - 格式 'ORD-xxxxxxxx'
 */
function generateOrderId() {
  // 請實作此函式
  // 提示：可以用 Date.now().toString(36) + Math.random().toString(36).slice(2)
  const unique = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `ORD-${unique.slice(0, 8)}`;
}

/**
 * 2. 產生購物車項目 ID
 * @returns {string} - 格式 'CART-xxxxxxxx'
 */
function generateCartItemId() {
  // 請實作此函式
  const unique = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `CART-${unique.slice(0, 8)}`;
}

// ========================================
// 任務四：使用 Axios 串接 API
// ========================================

/**
 * 1. 取得產品列表（使用 Axios）
 * @returns {Promise<Array>} - 回傳 products 陣列
 */
async function getProductsWithAxios() {
  // 請實作此函式
  // 提示：axios.get() 會自動解析 JSON，不需要 .json()
  // 回傳 response.data.products

  try {
    const response = await axios.get(
      `${BASE_URL}/api/livejs/v1/customer/${API_PATH}/products`,
    );

    // console.log(response);
    // 檢核 API 回傳格式
    if (!response || !response.data || !Array.isArray(response.data.products)) {
      throw new Error("API 回傳格式錯誤");
    }

    return response.data.products;
  } catch (error) {
    console.error("取得產品失敗:", error.response || error.message);
    return [];
  }
}

/**
 * 2. 加入購物車（使用 Axios）
 * @param {string} productId - 產品 ID
 * @param {number} quantity - 數量
 * @returns {Promise<Object>} - 回傳購物車資料
 */
async function addToCartWithAxios(productId, quantity) {
  // 請實作此函式
  // 提示：axios.post(url, data) 會自動設定 Content-Type
  try {
    if (!productId) {
      throw new Error("productId 不可為空");
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("quantity 必須為正整數");
    }

    const response = await axios.post(
      `${BASE_URL}/api/livejs/v1/customer/${API_PATH}/carts`,
      {
        data: { productId, quantity },
      },
    );

    if (!response || !response.data || !Array.isArray(response.data.carts)) {
      throw new Error("API 回傳格式錯誤");
    }
    // console.log(response.data);
    return response.data;
  } catch (error) {
    console.error("加入購物車失敗:", error.response?.data || error.message);
    return null;
  }
}

/**
 * 3. 取得訂單（使用 Axios，需認證）
 * @returns {Promise<Array>} - 回傳訂單陣列
 */
async function getOrdersWithAxios() {
  // 請實作此函式
  // 提示：axios.get(url, { headers: { authorization: token } })
  try {
    if (!ADMIN_TOKEN) {
      throw new Error("缺少 ADMIN_TOKEN");
    }
    const response = await axios.get(
      `${BASE_URL}/api/livejs/v1/admin/${API_PATH}/orders`,
      { headers: { authorization: ADMIN_TOKEN } },
    );

    if (!response || !response.data || !Array.isArray(response.data.orders)) {
      throw new Error("API 回傳格式錯誤");
    }

    return response.data.orders;
  } catch (error) {
    console.error("取得訂單失敗:", error.response?.data || error.message);
    return [];
  }
}

/*
比較題：請說明 fetch 和 axios 的主要差異

1. _JSON 解析:	fetch要手動 await response.json()	;
             axios自動解析，直接用 response.data

2. Content-Type: fetch做POST 要手動設 headers: { 'Content-Type': 'application/json' }	;axios 自動設定 

3. 錯誤處理:	 fetch遇到4xx/5xx 不會拋錯（要自己檢查 response.ok）	;axios 4xx/5xx 自動拋錯，直接進 catch

*/

// ========================================
// 任務五：整合應用 (挑戰)
// ========================================

/**
 * 建立一個完整的「訂單服務」物件
 */
const OrderService = {
  apiPath: API_PATH,
  baseURL: BASE_URL,
  token: ADMIN_TOKEN,

  /**
   * 使用 axios 取得訂單
   * @returns {Promise<Array>} - 訂單陣列
   */
  async fetchOrders() {
    // 請實作此函式
    try {
      if (!ADMIN_TOKEN) {
        throw new Error("缺少 ADMIN_TOKEN");
      }
      const response = await axios.get(
        `${BASE_URL}/api/livejs/v1/admin/${API_PATH}/orders`,
        { headers: { authorization: ADMIN_TOKEN } },
      );

      if (!response || !response.data || !Array.isArray(response.data.orders)) {
        throw new Error("API 回傳格式錯誤");
      }

      return response.data.orders;
    } catch (error) {
      console.error("取得訂單失敗:", error.response?.data || error.message);
      return [];
    }
  },

  /**
   * 使用 dayjs 格式化訂單日期
   * @param {Array} orders - 訂單陣列
   * @returns {Array} - 為每筆訂單加上 formattedDate 欄位
   */
  formatOrders(orders) {
    // 請實作此函式
    if (!Array.isArray(orders)) {
      console.warn("orders is not array or empty");
      return [];
    }

    return orders.map((item) => {
      const formattedDate = item.createdAt
        ? dayjs(item.createdAt * 1000).format("YYYY-MM-DD")
        : "無日期";

      return {
        ...item,
        formattedDate,
      };
    });
  },

  /**
   * 篩選未付款訂單
   * @param {Array} orders - 訂單陣列
   * @returns {Array} - paid: false 的訂單
   */
  filterUnpaidOrders(orders) {
    // 請實作此函式
    if (!Array.isArray(orders)) {
      console.warn("orders is not array or empty");
      return [];
    }

    //paid: undefined 或欄位不存在
    return orders.filter((item) => item.paid !== true);
  },

  /**
   * 驗證訂單使用者資料
   * @param {Object} userInfo - 使用者資料
   * @returns {Object} - 驗證結果
   */
  validateUserInfo(userInfo) {
    if (!userInfo) {
      throw new Error("userInfo is required");
    }
    return validateOrderUser(userInfo);
  },

  /**
   * 整合：取得未付款訂單，並格式化日期
   * @returns {Promise<Array>} - 格式化後的未付款訂單
   */
  async getUnpaidOrdersFormatted() {
    const orders = await this.fetchOrders();
    const unpaid = this.filterUnpaidOrders(orders);
    return this.formatOrders(unpaid);
  },
};

// ========================================
// 匯出函式供測試使用
// ========================================
module.exports = {
  API_PATH,
  BASE_URL,
  ADMIN_TOKEN,
  formatOrderDate,
  getDaysAgo,
  isOrderOverdue,
  getThisWeekOrders,
  validateOrderUser,
  validateCartQuantity,
  generateOrderId,
  generateCartItemId,
  getProductsWithAxios,
  addToCartWithAxios,
  getOrdersWithAxios,
  OrderService,
};

// ========================================
// 直接執行測試
// ========================================
if (require.main === module) {
  // 測試資料
  const testOrders = [
    {
      id: "order-1",
      createdAt: Math.floor(Date.now() / 1000) - 86400 * 3,
      paid: false,
    },
    {
      id: "order-2",
      createdAt: Math.floor(Date.now() / 1000) - 86400 * 10,
      paid: true,
    },
    { id: "order-3", createdAt: Math.floor(Date.now() / 1000), paid: false },
  ];

  async function runTests() {
    console.log("=== 第七週作業測試 ===\n");
    console.log("API_PATH:", API_PATH);
    console.log("");

    // 任務一測試
    console.log("--- 任務一：dayjs 日期處理 ---");
    const timestamp = 1704067200;
    console.log("formatOrderDate:", formatOrderDate(timestamp));
    console.log("getDaysAgo:", getDaysAgo(testOrders[0].createdAt));
    console.log("isOrderOverdue:", isOrderOverdue(testOrders[1].createdAt));
    console.log(
      "getThisWeekOrders:",
      getThisWeekOrders(testOrders)?.length,
      "筆",
    );

    // 任務二測試
    console.log("\n--- 任務二：資料驗證 ---");
    const validUser = {
      name: "王小明",
      tel: "0912345678",
      email: "test@example.com",
      address: "台北市信義區",
      payment: "Credit Card",
    };
    console.log("validateOrderUser (valid):", validateOrderUser(validUser));

    const invalidUser = {
      name: "",
      tel: "1234",
      email: "invalid",
      address: "",
      payment: "Bitcoin",
    };
    console.log("validateOrderUser (invalid):", validateOrderUser(invalidUser));

    console.log("validateCartQuantity (5):", validateCartQuantity(5));
    console.log("validateCartQuantity (0):", validateCartQuantity(0));

    // 任務三測試
    console.log("\n--- 任務三：ID 產生 ---");
    console.log("generateOrderId:", generateOrderId());
    console.log("generateCartItemId:", generateCartItemId());

    // 任務四測試
    if (API_PATH) {
      console.log("\n--- 任務四：Axios API 串接 ---");
      try {
        const products = await getProductsWithAxios();
        console.log(
          "getProductsWithAxios:",
          products ? `成功取得 ${products.length} 筆產品` : "回傳 undefined",
        );
      } catch (error) {
        console.log("getProductsWithAxios 錯誤:", error.message);
      }
    } else {
      console.log("\n--- 任務四：請先在 .env 設定 API_PATH ---");
    }

    console.log("\n=== 測試結束 ===");
    console.log("\n提示：執行 node test.js 進行完整驗證");
  }

  runTests();
}
