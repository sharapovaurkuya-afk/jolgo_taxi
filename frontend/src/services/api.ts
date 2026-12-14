const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
// ========================================
// 1. ПОЛЬЗОВАТЕЛИ И АВТОРИЗАЦИЯ
// ========================================

export type User = {
  id: number;
  userId?: number;
  fullName: string;
  phone: string;
  role: 'PASSENGER' | 'DRIVER' | 'ADMIN';
  rating?: number | null;
  ratingsCount?: number | null;
  createdAt?: string;
};

export type AuthResponse = {
  message: string;
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  userId: number;
  fullName: string;
  phone: string;
  role: User['role'];
  rating?: number | null;
  ratingsCount?: number | null;
};

type AuthData = {
  phone: string;
  password: string;
};

type RegisterData = AuthData & {
  fullName: string;
  role: 'PASSENGER' | 'DRIVER';
  carModel?: string;
  carColor?: string;
  carNumber?: string;
};

// ========================================
// 2. ЗАКАЗЫ
// ========================================

export type CreateOrderData = {
  pickupAddress: string;
  destinationAddress: string;
  tariff: string;
  price: number;
};

export type OrderStatus =
  | 'SEARCHING'
  | 'ACCEPTED'
  | 'DRIVER_ARRIVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type OrderResponse = {
  id: number;

  passengerName: string;
  passengerPhone: string;

  driverName: string;
  driverPhone: string;
  driverCarModel?: string | null;
  driverCarColor?: string | null;
  driverCarNumber?: string | null;

  pickupAddress: string;
  destinationAddress: string;

  tariff: string;
  price: number;
  status: OrderStatus;
  createdAt: string;

  driverLatitude?: number | null;
  driverLongitude?: number | null;
  driverLocationUpdatedAt?: string | null;

  rating?: number | null;
  ratingTags?: string[] | null;
  ratingComment?: string | null;

  cancelReasons?: string[] | null;
  cancelComment?: string | null;
};

export type CancelOrderData = {
  reasons: string[];
  comment?: string;
};

// ========================================
// 3. GPS
// ========================================

export type DriverLocationResponse = {
  latitude: number;
  longitude: number;
  updatedAt: string;
};

// ========================================
// 4. ПЛАТЕЖИ
// ========================================

export type PaymentMethod = 'ELCART' | 'MBANK';

export type PaymentResponse = {
  message: string;
  paymentId: number;
  orderId: number;
  amount: number;
  paymentMethod: PaymentMethod;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
};

// ========================================
// 5. ПРИВЯЗАННЫЕ КАРТЫ
// ========================================

export type PaymentMethodInfo = {
  id: number;
  paymentProvider: PaymentMethod;
  lastFourDigits: string;
  isDefault: boolean;
  createdAt: string;
};

export type AddPaymentMethodData = {
  paymentProvider: PaymentMethod;
  lastFourDigits: string;
};

export type AddPaymentMethodResponse = {
  message: string;
  id: number;
  paymentProvider: PaymentMethod;
  lastFourDigits: string;
  isDefault: boolean;
};

// ========================================
// 6. РЕЙТИНГ И ОТЗЫВЫ
// ========================================

export type RateOrderData = {
  rating: number;
  tags?: string[];
  comment?: string;
};

export type DriverReviewItem = {
  orderId: number;
  rating: number;
  tags?: string[];
  comment?: string;
  submittedAt?: string;
};

export type DriverRatingsResponse = {
  averageRating: number;
  ratingsCount: number;
  reviews: DriverReviewItem[];
};

// ========================================
// 7. АДМИНИСТРАТИВНАЯ ПАНЕЛЬ
// ========================================

export type AdminDashboard = {
  totalUsers: number;
  totalPassengers: number;
  totalDrivers: number;
  totalOrders: number;
  searchingOrders: number;
  activeOrders: number;
  completedOrders: number;
  totalPaid: number;
  totalPayments: number;
};

export type AdminUser = {
  id: number;
  fullName: string;
  phone: string;
  role: 'PASSENGER' | 'DRIVER' | 'ADMIN';
  carModel?: string | null;
  carColor?: string | null;
  carNumber?: string | null;
  createdAt?: string;
};

export type AdminOrder = {
  id: number;
  passengerName: string;
  passengerPhone: string;
  driverName: string | null;
  driverPhone: string | null;
  pickupAddress: string;
  destinationAddress: string;
  tariff: string;
  price: number;
  status: OrderStatus;
  createdAt: string;
  cancelReasons?: string[] | null;
  cancelComment?: string | null;
};

export type AdminPayment = {
  id: number;
  orderId: number;
  passengerName: string;
  amount: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
};

// ========================================
// 8. JWT ТОКЕНЫ
// ========================================

function saveTokens(data: AuthResponse) {
  localStorage.setItem('accessToken', data.accessToken);
  localStorage.setItem('refreshToken', data.refreshToken);
}

export function clearTokens() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

// ========================================
// 9. НОРМАЛИЗАЦИЯ ТЕЛЕФОНА
// ========================================

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');

  if (digits.startsWith('996')) {
    return `0${digits.slice(3)}`;
  }

  if (digits.startsWith('0')) {
    return digits;
  }

  return `0${digits}`;
}

// ========================================
// 10. ОБРАБОТКА ОШИБОК
// ========================================

async function readError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    return data.message || 'Произошла ошибка';
  } catch {
    return `Ошибка сервера: ${response.status}`;
  }
}

// ========================================
// 11. РЕГИСТРАЦИЯ
// ========================================

export async function register(data: RegisterData) {
  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...data,
      phone: normalizePhone(data.phone),
    }),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  return response.json();
}

// ========================================
// 12. ВХОД
// ========================================

export async function login(data: AuthData): Promise<AuthResponse> {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      phone: normalizePhone(data.phone),
      password: data.password,
    }),
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const result: AuthResponse = await response.json();

  saveTokens(result);

  return result;
}

// ========================================
// 13. ОБНОВЛЕНИЕ ТОКЕНОВ
// ========================================

export async function refreshTokens(): Promise<AuthResponse> {
  const refreshToken = localStorage.getItem('refreshToken');

  if (!refreshToken) {
    clearTokens();
    throw new Error('Необходимо войти в аккаунт');
  }

  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    clearTokens();
    throw new Error('Сессия истекла. Войдите снова');
  }

  const result: AuthResponse = await response.json();

  saveTokens(result);

  return result;
}

// ========================================
// 14. ОБЩАЯ ФУНКЦИЯ ЗАПРОСОВ С JWT
// ========================================

async function authorizedRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  let accessToken = localStorage.getItem('accessToken');

  if (!accessToken) {
    throw new Error('Необходимо войти в аккаунт');
  }

  const sendRequest = (token: string) => {
    const headers = new Headers(options.headers);

    headers.set('Authorization', `Bearer ${token}`);

    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    return fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  };

  let response = await sendRequest(accessToken);

  if (response.status === 401) {
    const updated = await refreshTokens();
    accessToken = updated.accessToken;
    response = await sendRequest(accessToken);
  }

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// ========================================
// 15. ПРОФИЛЬ
// ========================================

export async function getProfile(): Promise<User> {
  return authorizedRequest<User>('/api/users/me');
}

// ========================================
// 16. СОЗДАНИЕ ЗАКАЗА
// ========================================

export async function createOrder(
  data: CreateOrderData
): Promise<OrderResponse> {
  return authorizedRequest<OrderResponse>('/api/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ========================================
// 17. ЗАПРОСЫ ВОДИТЕЛЯ И СТАТУСЫ ЗАКАЗА
// ========================================

async function driverRequest<T>(
  endpoint: string,
  method: 'GET' | 'POST' = 'GET',
  body?: unknown
): Promise<T> {
  return authorizedRequest<T>(endpoint, {
    method,
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });
}

// ========================================
// 18. СВОБОДНЫЕ ЗАКАЗЫ
// ========================================

export async function getAvailableOrders(): Promise<OrderResponse[]> {
  return driverRequest<OrderResponse[]>('/api/orders/available');
}

// ========================================
// 19. ПРИНЯТИЕ ЗАКАЗА
// ========================================

export async function acceptOrder(
  orderId: number
): Promise<OrderResponse> {
  return driverRequest<OrderResponse>(
    `/api/orders/${orderId}/accept`,
    'POST'
  );
}

// ========================================
// 20. ВОДИТЕЛЬ ПРИБЫЛ
// ========================================

export async function driverArrived(
  orderId: number
): Promise<OrderResponse> {
  return driverRequest<OrderResponse>(
    `/api/orders/${orderId}/arrived`,
    'POST'
  );
}

// ========================================
// 21. НАЧАЛО ПОЕЗДКИ
// ========================================

export async function startTrip(
  orderId: number
): Promise<OrderResponse> {
  return driverRequest<OrderResponse>(
    `/api/orders/${orderId}/start`,
    'POST'
  );
}

// ========================================
// 22. ЗАВЕРШЕНИЕ ПОЕЗДКИ
// ========================================

export async function completeTrip(
  orderId: number
): Promise<OrderResponse> {
  return driverRequest<OrderResponse>(
    `/api/orders/${orderId}/complete`,
    'POST'
  );
}

// ========================================
// 23. ОТМЕНА ПОЕЗДКИ
// ========================================

export async function cancelOrder(
  orderId: number,
  data?: CancelOrderData
): Promise<OrderResponse> {
  return authorizedRequest<OrderResponse>(
    `/api/orders/${orderId}/cancel`,
    {
      method: 'POST',
      ...(data ? { body: JSON.stringify(data) } : {}),
    }
  );
}

// ========================================
// 24. ИСТОРИЯ ВОДИТЕЛЯ
// ========================================

export async function getDriverHistory(): Promise<OrderResponse[]> {
  return driverRequest<OrderResponse[]>('/api/orders/driver/history');
}

// ========================================
// 25. ИСТОРИЯ ПАССАЖИРА
// ========================================

export async function getPassengerHistory(): Promise<OrderResponse[]> {
  return driverRequest<OrderResponse[]>('/api/orders/passenger/history');
}

// ========================================
// 26. ОТПРАВКА И ПОЛУЧЕНИЕ РЕЙТИНГА
// ========================================

export async function rateOrder(
  orderId: number,
  data: RateOrderData
): Promise<OrderResponse> {
  return authorizedRequest<OrderResponse>(
    `/api/orders/${orderId}/rating`,
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

export async function getDriverRatings(): Promise<DriverRatingsResponse> {
  return driverRequest<DriverRatingsResponse>('/api/orders/driver/ratings');
}

// ========================================
// 27. ОТПРАВКА GPS ВОДИТЕЛЯ
// ========================================

export async function updateDriverLocation(
  orderId: number,
  latitude: number,
  longitude: number
): Promise<DriverLocationResponse> {
  return driverRequest<DriverLocationResponse>(
    `/api/orders/${orderId}/location`,
    'POST',
    { latitude, longitude }
  );
}

// ========================================
// 28. ПОЛУЧЕНИЕ GPS ВОДИТЕЛЯ
// ========================================

export async function getDriverLocation(
  orderId: number
): Promise<DriverLocationResponse | null> {
  const result = await driverRequest<
    DriverLocationResponse | undefined
  >(`/api/orders/${orderId}/location`);

  return result ?? null;
}

// ========================================
// 29. ДЕМОНСТРАЦИОННАЯ ОПЛАТА
// ========================================

export async function createPayment(
  orderId: number,
  paymentMethod: PaymentMethod
): Promise<PaymentResponse> {
  return authorizedRequest<PaymentResponse>(
    '/api/payments/demo',
    {
      method: 'POST',
      body: JSON.stringify({
        orderId,
        paymentMethod,
      }),
    }
  );
}

// ========================================
// 30. ПОЛУЧЕНИЕ ПРИВЯЗАННЫХ КАРТ
// ========================================

export async function getPaymentMethods(): Promise<PaymentMethodInfo[]> {
  return authorizedRequest<PaymentMethodInfo[]>('/api/payment-methods');
}

// ========================================
// 31. ДОБАВЛЕНИЕ БАНКОВСКОЙ КАРТЫ
// ========================================

export async function addPaymentMethod(
  data: AddPaymentMethodData
): Promise<AddPaymentMethodResponse> {
  return authorizedRequest<AddPaymentMethodResponse>(
    '/api/payment-methods',
    {
      method: 'POST',
      body: JSON.stringify(data),
    }
  );
}

// ========================================
// 32. АДМИН: СТАТИСТИКА
// ========================================

export function getAdminDashboard(): Promise<AdminDashboard> {
  return authorizedRequest<AdminDashboard>(
    '/api/admin/dashboard'
  );
}

// ========================================
// 33. АДМИН: ВСЕ ПОЛЬЗОВАТЕЛИ
// ========================================

export function getAdminUsers(): Promise<AdminUser[]> {
  return authorizedRequest<AdminUser[]>('/api/admin/users');
}

// ========================================
// 34. АДМИН: ПАССАЖИРЫ
// ========================================

export function getAdminPassengers(): Promise<AdminUser[]> {
  return authorizedRequest<AdminUser[]>('/api/admin/passengers');
}

// ========================================
// 35. АДМИН: ВОДИТЕЛИ
// ========================================

export function getAdminDrivers(): Promise<AdminUser[]> {
  return authorizedRequest<AdminUser[]>('/api/admin/drivers');
}

// ========================================
// 36. АДМИН: ЗАКАЗЫ
// ========================================

export function getAdminOrders(): Promise<AdminOrder[]> {
  return authorizedRequest<AdminOrder[]>('/api/admin/orders');
}

// ========================================
// 37. АДМИН: ПЛАТЕЖИ
// ========================================

export function getAdminPayments(): Promise<AdminPayment[]> {
  return authorizedRequest<AdminPayment[]>('/api/admin/payments');
}

// ========================================
// 38. ВЫХОД
// ========================================

export function logout() {
  clearTokens();
}