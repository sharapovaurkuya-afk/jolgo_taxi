import { useEffect, useRef, useState } from 'react';

import {
  CarFront,
  Clock3,
  Wallet,
  UserRound,
  History,
  ArrowLeftRight,
  Star,
  ShieldCheck,
  Navigation,
  MapPin,
  Menu,
  RefreshCw,
  CheckCircle2,
  Play,
  Phone,
  XCircle,
} from 'lucide-react';

import MapView, {
  type RouteSummary,
} from './components/MapView';

import AddressAutocomplete, {
  type Place,
} from './components/AddressAutocomplete';

import AuthModal from './components/AuthModal';
import AdminPanel from './components/AdminPanel';
import {
  logout,
  createOrder,
  getPaymentMethods,
  addPaymentMethod,
  createPayment,
  getAvailableOrders,
  acceptOrder,
  driverArrived,
  startTrip,
  completeTrip,
  cancelOrder,
  getDriverHistory,
  getPassengerHistory,
  updateDriverLocation,
  getDriverLocation,
  rateOrder,
  getDriverRatings,
  type AuthResponse,
  type OrderResponse,
  type PaymentMethod,
  type PaymentMethodInfo,
  type PaymentResponse,
  type DriverRatingsResponse,
} from './services/api';

import './App.css';

// ========================================
// ТИПЫ ТАРИФОВ И ОТЗЫВА
// ========================================

type Tariff = {
  name: string;
  description: string;
  baseFare: number;
  pricePerKm: number;
  trafficPricePerMinute: number;
  waitingPricePerMinute: number;
  icon: string;
};

type FlexibleOrder = OrderResponse & {
  driver?: {
    fullName?: string;
    name?: string;
    phone?: string;
    carModel?: string;
    carColor?: string;
    carNumber?: string;
  } | null;
  carModel?: string | null;
  carColor?: string | null;
  carNumber?: string | null;
};

type TripRatingRecord = {
  orderId: number;
  rating: number;
  tags: string[];
  comment: string;
  submittedAt: string;
};

type DriverRatingSummary = {
  averageRating: number;
  ratingsCount: number;
  starCounts: Record<number, number>;
  reviews: TripRatingRecord[];
};

// ========================================
// ТАРИФЫ, ПОДСКАЗКИ ОЦЕНКИ И ПРИЧИНЫ ОТМЕНЫ
// ========================================

const tariffs: Tariff[] = [
  {
    name: 'Standard',
    description: 'Комфортная поездка',
    baseFare: 70,
    pricePerKm: 20,
    trafficPricePerMinute: 4,
    waitingPricePerMinute: 5,
    icon: '🚗',
  },
  {
    name: 'Comfort',
    description: 'Больше пространства',
    baseFare: 100,
    pricePerKm: 28,
    trafficPricePerMinute: 5.6,
    waitingPricePerMinute: 7,
    icon: '🚘',
  },
  {
    name: 'Business',
    description: 'Премиальный класс',
    baseFare: 130,
    pricePerKm: 36,
    trafficPricePerMinute: 7.2,
    waitingPricePerMinute: 9,
    icon: '🚙',
  },
];

const FREE_WAITING_MINUTES = 3;

const RATING_LABELS: Record<number, string> = {
  1: 'Очень плохо',
  2: 'Плохо',
  3: 'Нормально',
  4: 'Хорошо',
  5: 'Отлично!',
};

const QUICK_TAGS = [
  'Вежливый водитель',
  'Чистый салон',
  'Быстро доехали',
  'Плавная езда',
];

const PASSENGER_CANCEL_REASONS = [
  'Долгое ожидание машины',
  'Изменились планы',
  'Ошибся с адресом подачи',
  'Водитель едет в другую сторону',
  'Высокая стоимость поездки',
];

const DRIVER_CANCEL_REASONS = [
  'Пассажир не выходит на связь',
  'Неверный адрес подачи',
  'Перекрыта дорога / пробка',
  'Неисправность автомобиля',
  'Пассажир с крупным багажом / животными',
];

function formatElapsedDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes} мин ${String(seconds).padStart(2, '0')} сек`;
}

function extractDriverDetails(order: OrderResponse | null) {
  const flex = (order ?? {}) as FlexibleOrder;
  return {
    name:
      flex.driverName ||
      flex.driver?.fullName ||
      flex.driver?.name ||
      'Назначен',
    phone: flex.driverPhone || flex.driver?.phone || '',
    carModel:
      flex.driverCarModel ||
      flex.carModel ||
      flex.driver?.carModel ||
      'Не указано',
    carColor:
      flex.driverCarColor ||
      flex.carColor ||
      flex.driver?.carColor ||
      'Не указан',
    carNumber:
      flex.driverCarNumber ||
      flex.carNumber ||
      flex.driver?.carNumber ||
      'Не указан',
  };
}

function getDriverPopupMessage(status: OrderResponse['status'] | undefined): string {
  switch (status) {
    case 'ACCEPTED':
      return 'едет к вам';
    case 'DRIVER_ARRIVED':
      return 'Водитель ожидает вас';
    case 'IN_PROGRESS':
      return 'Поездка началась · едем по маршруту';
    default:
      return 'едет к вам';
  }
}

function getDriverRatingSummary(
  driverOrders: OrderResponse[],
  serverRatings: DriverRatingsResponse | null,
  user?: AuthResponse | null
): DriverRatingSummary {
  const starCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  if (serverRatings && serverRatings.ratingsCount > 0) {
    const reviews: TripRatingRecord[] = (serverRatings.reviews ?? []).map((r) => ({
      orderId: r.orderId,
      rating: r.rating,
      tags: Array.isArray(r.tags) ? r.tags : [],
      comment: r.comment ?? '',
      submittedAt: r.submittedAt ?? '',
    }));

    for (const item of reviews) {
      const clamped = Math.min(5, Math.max(1, Math.round(item.rating)));
      starCounts[clamped] = (starCounts[clamped] ?? 0) + 1;
    }

    return {
      averageRating: Number(serverRatings.averageRating.toFixed(1)),
      ratingsCount: serverRatings.ratingsCount,
      starCounts,
      reviews,
    };
  }

  const fromHistory: TripRatingRecord[] = driverOrders
    .filter((o) => typeof o.rating === 'number' && (o.rating ?? 0) > 0)
    .map((o) => ({
      orderId: o.id,
      rating: o.rating as number,
      tags: Array.isArray(o.ratingTags) ? o.ratingTags : [],
      comment: o.ratingComment ?? '',
      submittedAt: o.createdAt ?? '',
    }));

  if (fromHistory.length > 0) {
    for (const item of fromHistory) {
      const clamped = Math.min(5, Math.max(1, Math.round(item.rating)));
      starCounts[clamped] = (starCounts[clamped] ?? 0) + 1;
    }
    const sum = fromHistory.reduce((acc, item) => acc + item.rating, 0);
    return {
      averageRating: Number((sum / fromHistory.length).toFixed(1)),
      ratingsCount: fromHistory.length,
      starCounts,
      reviews: fromHistory,
    };
  }

  const collected: TripRatingRecord[] = [];
  const seenKeys = new Set<string>();

  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('jolgo_trip_rating_') || seenKeys.has(key)) {
        continue;
      }
      seenKeys.add(key);
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as TripRatingRecord;
      if (parsed && typeof parsed.rating === 'number') {
        collected.push({
          ...parsed,
          tags: Array.isArray(parsed.tags) ? parsed.tags : [],
          comment: parsed.comment ?? '',
        });
      }
    }
  } catch {
    // ignore storage errors
  }

  for (const item of collected) {
    const clamped = Math.min(5, Math.max(1, Math.round(item.rating)));
    starCounts[clamped] = (starCounts[clamped] ?? 0) + 1;
  }

  const sortedReviews = [...collected].sort((a, b) =>
    (b.submittedAt || '').localeCompare(a.submittedAt || '')
  );

  if (collected.length > 0) {
    const sum = collected.reduce((acc, item) => acc + item.rating, 0);
    return {
      averageRating: Number((sum / collected.length).toFixed(1)),
      ratingsCount: collected.length,
      starCounts,
      reviews: sortedReviews,
    };
  }

  if (typeof user?.rating === 'number' && user.rating > 0) {
    return {
      averageRating: Number(user.rating.toFixed(1)),
      ratingsCount: user.ratingsCount ?? 0,
      starCounts,
      reviews: [],
    };
  }

  return {
    averageRating: 0,
    ratingsCount: 0,
    starCounts,
    reviews: [],
  };
}

async function fetchRoadPoints(
  fromLat: number,
  fromLon: number,
  toLat: number,
  toLon: number,
  signal: AbortSignal
): Promise<[number, number][]> {
  const apiKey = import.meta.env.VITE_TOMTOM_API_KEY;
  if (!apiKey) {
    return [[fromLat, fromLon], [toLat, toLon]];
  }

  const locations = `${fromLat},${fromLon}:${toLat},${toLon}`;
  const params = new URLSearchParams({
    traffic: 'true',
    routeType: 'fastest',
    travelMode: 'car',
    routeRepresentation: 'polyline',
    key: apiKey,
  });

  const url = `https://api.tomtom.com/routing/1/calculateRoute/${locations}/json?${params.toString()}`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    return [[fromLat, fromLon], [toLat, toLon]];
  }

  const data = await response.json();
  const points: [number, number][] =
    data.routes?.[0]?.legs?.flatMap(
      (leg: { points: { latitude: number; longitude: number }[] }) =>
        leg.points.map(
          (p: { latitude: number; longitude: number }) =>
            [p.latitude, p.longitude] as [number, number]
        )
    ) ?? [];

  return points.length >= 2 ? points : [[fromLat, fromLon], [toLat, toLon]];
}

// ========================================
// ГЛАВНЫЙ КОМПОНЕНТ
// ========================================

function App() {
  // АДРЕСА

  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');

  const [pickupPlace, setPickupPlace] =
    useState<Place | null>(null);

  const [destinationPlace, setDestinationPlace] =
    useState<Place | null>(null);

  // МАРШРУТ

  const [routeSummary, setRouteSummary] =
    useState<RouteSummary | null>(null);

  const [tripRoadPoints, setTripRoadPoints] =
    useState<[number, number][]>([]);

  const [activeRoadPath, setActiveRoadPath] =
    useState<[number, number][] | null>(null);

  // ТАРИФ

  const [selectedTariff, setSelectedTariff] =
    useState('Standard');

  // ЗАКАЗ И ОТМЕНА

  const [ordered, setOrdered] = useState(false);

  const [orderLoading, setOrderLoading] =
    useState(false);

  const [cancelLoading, setCancelLoading] =
    useState(false);

  const [orderError, setOrderError] =
    useState('');

  const [createdOrder, setCreatedOrder] =
    useState<OrderResponse | null>(null);

  const [cancelModalTarget, setCancelModalTarget] = useState<{
    orderId: number;
    role: 'PASSENGER' | 'DRIVER';
  } | null>(null);

  const [selectedCancelReasons, setSelectedCancelReasons] =
    useState<string[]>([]);

  const [cancelCustomComment, setCancelCustomComment] =
    useState('');

  // ОЦЕНКА ПОСЛЕ ЗАВЕРШЕНИЯ ПОЕЗДКИ

  const [ratingModalOpen, setRatingModalOpen] =
    useState(false);

  const [ratingValue, setRatingValue] =
    useState<number>(5);

  const [selectedTags, setSelectedTags] =
    useState<string[]>([]);

  const [ratingComment, setRatingComment] =
    useState('');

  const [ratingSubmitting, setRatingSubmitting] =
    useState(false);

  const [submittedRating, setSubmittedRating] =
    useState<TripRatingRecord | null>(null);

  const promptedCompletedOrderIdsRef = useRef<Set<number>>(new Set());

  // СЧЁТЧИК ВРЕМЕНИ ПОЕЗДКИ (IN_PROGRESS)

  const [tripStartedAtMs, setTripStartedAtMs] =
    useState<number | null>(null);

  const [tripElapsedSeconds, setTripElapsedSeconds] =
    useState(0);

  // ПРИВЯЗАННЫЕ КАРТЫ

  const [paymentMethods, setPaymentMethods] =
    useState<PaymentMethodInfo[]>([]);

  const [lastFourDigits, setLastFourDigits] =
    useState('');

  const [cardLoading, setCardLoading] =
    useState(false);

  const [cardError, setCardError] =
    useState('');

  // ОПЛАТА

  const [paymentLoading, setPaymentLoading] =
    useState(false);

  const [paymentResult, setPaymentResult] =
    useState<PaymentResponse | null>(null);

  const [paymentError, setPaymentError] =
    useState('');

  const [paymentChoice, setPaymentChoice] =
    useState<'ELCART' | 'MBANK' | 'CASH'>('ELCART');

  const [cashNotice, setCashNotice] =
    useState(false);

  // МОБИЛЬНОЕ МЕНЮ

  const [menuOpen, setMenuOpen] = useState(false);

  // АВТОРИЗАЦИЯ

  const [authOpen, setAuthOpen] = useState(false);

  const [currentUser, setCurrentUser] =
    useState<AuthResponse | null>(null);

  const [profileOpen, setProfileOpen] =
    useState(false);

  // КАБИНЕТ ВОДИТЕЛЯ

  const [availableOrders, setAvailableOrders] =
    useState<OrderResponse[]>([]);

  const [driverHistory, setDriverHistory] =
    useState<OrderResponse[]>([]);

  const [driverServerRatings, setDriverServerRatings] =
    useState<DriverRatingsResponse | null>(null);

  const [activeDriverOrder, setActiveDriverOrder] =
    useState<OrderResponse | null>(null);

  const [driverLoading, setDriverLoading] =
    useState(false);

  const [driverActionLoading, setDriverActionLoading] =
    useState(false);

  const [driverError, setDriverError] =
    useState('');

  // ТЕКУЩАЯ СТРАНИЦА ВОДИТЕЛЯ

  const [driverPage, setDriverPage] =
    useState<'dashboard' | 'history' | 'rating'>('dashboard');

  // GPS ВОДИТЕЛЯ И КООРДИНАТЫ ЦЕЛИ МАРШРУТА

  const [driverLocation, setDriverLocation] =
    useState<Place | null>(null);

  const [driverMapTarget, setDriverMapTarget] =
    useState<Place | null>(null);

  const [driverLocationError, setDriverLocationError] =
    useState('');

  const [driverMapLoading, setDriverMapLoading] =
    useState(false);

  // GPS ВОДИТЕЛЯ НА КАРТЕ ПАССАЖИРА
  const [passengerDriverLocation, setPassengerDriverLocation] =
    useState<Place | null>(null);

  // ========================================
  // ПОКАЗ ФОРМЫ ОЦЕНКИ ПРИ СТАТУСЕ COMPLETED
  // ========================================

  useEffect(() => {
    if (
      currentUser?.role !== 'PASSENGER' ||
      !createdOrder ||
      createdOrder.status !== 'COMPLETED'
    ) {
      return;
    }

    setPassengerDriverLocation(null);
    setActiveRoadPath(null);

    if (promptedCompletedOrderIdsRef.current.has(createdOrder.id)) {
      return;
    }

    promptedCompletedOrderIdsRef.current.add(createdOrder.id);

    try {
      const savedRaw = localStorage.getItem(
        `jolgo_trip_rating_${createdOrder.id}`
      );
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw) as TripRatingRecord;
        setSubmittedRating(parsed);
        setRatingValue(parsed.rating);
        setSelectedTags(parsed.tags ?? []);
        setRatingComment(parsed.comment ?? '');
      } else {
        setSubmittedRating(null);
        setRatingValue(5);
        setSelectedTags([]);
        setRatingComment('');
      }
    } catch {
      setSubmittedRating(null);
    }

    setRatingModalOpen(true);
  }, [currentUser?.role, createdOrder?.id, createdOrder?.status]);

  // ========================================
  // СЧЁТЧИК ВРЕМЕНИ В ДОРОГЕ ПРИ IN_PROGRESS
  // ========================================

  useEffect(() => {
    if (createdOrder?.status === 'IN_PROGRESS') {
      const startMs = tripStartedAtMs ?? Date.now();
      if (!tripStartedAtMs) {
        setTripStartedAtMs(startMs);
      }

      const tick = () => {
        setTripElapsedSeconds(Math.floor((Date.now() - startMs) / 1000));
      };

      tick();
      const timerId = window.setInterval(tick, 1000);
      return () => window.clearInterval(timerId);
    }

    setTripStartedAtMs(null);
    setTripElapsedSeconds(0);
  }, [createdOrder?.status, tripStartedAtMs]);

  // ========================================
  // ПОЛУЧЕНИЕ МЕСТОПОЛОЖЕНИЯ ВОДИТЕЛЯ
  // ========================================

  useEffect(() => {
    if (currentUser?.role !== 'DRIVER' || !activeDriverOrder) {
      setDriverLocation(null);
      setDriverLocationError('');
      return;
    }

    if (!navigator.geolocation) {
      setDriverLocationError(
        'Браузер не поддерживает определение местоположения.'
      );
      return;
    }

    let lastSentAt = 0;

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        setDriverLocation({
          label: 'Моё местоположение',
          lat: latitude,
          lon: longitude,
        });
        setDriverLocationError('');

        const now = Date.now();

        if (now - lastSentAt >= 3000) {
          lastSentAt = now;

          try {
            await updateDriverLocation(
              activeDriverOrder.id,
              latitude,
              longitude
            );
          } catch (error) {
            console.error('Не удалось отправить GPS:', error);
            setDriverLocationError(
              'Не удалось отправить местоположение на сервер.'
            );
          }
        }
      },
      (error) => {
        setDriverLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'Разрешите доступ к геолокации в браузере.'
            : 'Не удалось определить местоположение. Проверьте GPS.'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [currentUser?.role, activeDriverOrder?.id]);

  // ========================================
  // ПАССАЖИР: ОБНОВЛЕНИЕ СТАТУСА ЗАКАЗА
  // ========================================

  useEffect(() => {
    if (
      currentUser?.role !== 'PASSENGER' ||
      !createdOrder ||
      ['COMPLETED', 'CANCELLED'].includes(createdOrder.status)
    ) {
      return;
    }

    let cancelled = false;
    let stoppedByRole = false;

    const checkOrderStatus = async () => {
      if (stoppedByRole) return;
      try {
        const orders = await getPassengerHistory();
        const latestOrder = orders.find(
          (order) => order.id === createdOrder.id
        );

        if (!cancelled && latestOrder) {
          setCreatedOrder(latestOrder);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (message.includes('Доступно только пассажирам') || message.includes('403')) {
          stoppedByRole = true;
          return;
        }
        console.error('Не удалось обновить статус заказа:', error);
      }
    };

    checkOrderStatus();
    const intervalId = window.setInterval(checkOrderStatus, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [currentUser?.role, createdOrder?.id, createdOrder?.status]);

  // ========================================
  // ПАССАЖИР: МЕДЛЕННОЕ ДВИЖЕНИЕ СТРОГО ПО ДОРОГАМ МАРШРУТА
  // ========================================

  useEffect(() => {
    if (
      currentUser?.role !== 'PASSENGER' ||
      !createdOrder ||
      !['ACCEPTED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(
        createdOrder.status
      )
    ) {
      setPassengerDriverLocation(null);
      setActiveRoadPath(null);
      return;
    }

    const targetPlace =
      createdOrder.status === 'IN_PROGRESS'
        ? destinationPlace
        : pickupPlace;

    if (!targetPlace) return;

    if (createdOrder.status === 'DRIVER_ARRIVED') {
      setPassengerDriverLocation({
        label: 'Ваш водитель',
        lat: targetPlace.lat,
        lon: targetPlace.lon,
      });
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    let stoppedByRole = false;
    let roadPoints: [number, number][] = [];
    let pointIndex = 0;

    const initRoadAndStep = async () => {
      if (stoppedByRole || cancelled) return;

      if (
        createdOrder.status === 'IN_PROGRESS' &&
        tripRoadPoints.length >= 2
      ) {
        roadPoints = [...tripRoadPoints];
      } else {
        let startLat = targetPlace.lat - (targetPlace.lat - 42.8746) * 0.25;
        let startLon = targetPlace.lon - (targetPlace.lon - 74.5698) * 0.25;

        try {
          const location = await getDriverLocation(createdOrder.id);
          const flexOrder = createdOrder as FlexibleOrder;
          if (typeof location?.latitude === 'number' && typeof location?.longitude === 'number') {
            startLat = location.latitude;
            startLon = location.longitude;
          } else if (
            typeof flexOrder.driverLatitude === 'number' &&
            typeof flexOrder.driverLongitude === 'number'
          ) {
            startLat = flexOrder.driverLatitude;
            startLon = flexOrder.driverLongitude;
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (message.includes('403') || message.includes('Доступно')) {
            stoppedByRole = true;
            return;
          }
        }

        if (createdOrder.status === 'IN_PROGRESS' && pickupPlace) {
          startLat = pickupPlace.lat;
          startLon = pickupPlace.lon;
        }

        roadPoints = await fetchRoadPoints(
          startLat,
          startLon,
          targetPlace.lat,
          targetPlace.lon,
          controller.signal
        );
      }

      if (cancelled || roadPoints.length === 0) return;

      setActiveRoadPath(roadPoints);
      pointIndex = 0;
      setPassengerDriverLocation({
        label: 'Ваш водитель',
        lat: roadPoints[0][0],
        lon: roadPoints[0][1],
      });
    };

    initRoadAndStep();

    const stepInterval = window.setInterval(() => {
      if (cancelled || stoppedByRole || roadPoints.length === 0) return;

      if (pointIndex < roadPoints.length - 1) {
        pointIndex += 1;
        const [lat, lon] = roadPoints[pointIndex];
        setPassengerDriverLocation({
          label: 'Ваш водитель',
          lat,
          lon,
        });
      } else {
        const lastPoint = roadPoints[roadPoints.length - 1];
        setPassengerDriverLocation({
          label: 'Ваш водитель',
          lat: lastPoint[0],
          lon: lastPoint[1],
        });
      }
    }, 1500);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(stepInterval);
    };
  }, [
    currentUser?.role,
    createdOrder?.id,
    createdOrder?.status,
    pickupPlace?.lat,
    pickupPlace?.lon,
    destinationPlace?.lat,
    destinationPlace?.lon,
    tripRoadPoints,
  ]);

  // ========================================
  // ПОЛУЧЕНИЕ КООРДИНАТ АДРЕСА ЗАКАЗА TOMTOM
  // ========================================

  useEffect(() => {
    if (!activeDriverOrder) {
      setDriverMapTarget(null);
      return;
    }

    const targetAddress =
      activeDriverOrder.status === 'ACCEPTED'
        ? activeDriverOrder.pickupAddress
        : activeDriverOrder.destinationAddress;

    const apiKey = import.meta.env.VITE_TOMTOM_API_KEY;

    if (!apiKey) {
      setDriverMapTarget(null);
      setDriverLocationError(
        'Не найден API-ключ TomTom. Проверьте frontend/.env.'
      );
      return;
    }

    const controller = new AbortController();

    async function findTarget() {
      try {
        setDriverMapLoading(true);

        const params = new URLSearchParams({
          key: apiKey,
          countrySet: 'KG',
          lat: '42.8746',
          lon: '74.5698',
          limit: '1',
          language: 'ru-RU',
        });

        const url = `https://api.tomtom.com/search/2/search/${encodeURIComponent(
          targetAddress
        )}.json?${params.toString()}`;
        const response = await fetch(url, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `TomTom вернул ошибку HTTP ${response.status}`
          );
        }

        const data = await response.json();
        const position = data.results?.[0]?.position;

        if (
          !position ||
          !Number.isFinite(position.lat) ||
          !Number.isFinite(position.lon)
        ) {
          throw new Error(
            'TomTom не смог определить координаты адреса заказа.'
          );
        }

        if (!controller.signal.aborted) {
          setDriverMapTarget({
            label: targetAddress,
            lat: position.lat,
            lon: position.lon,
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setDriverMapTarget(null);

          setDriverLocationError(
            error instanceof Error
              ? error.message
              : 'Не удалось найти адрес на карте.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setDriverMapLoading(false);
        }
      }
    }

    findTarget();

    return () => controller.abort();
  }, [
    activeDriverOrder?.id,
    activeDriverOrder?.status,
    activeDriverOrder?.pickupAddress,
    activeDriverOrder?.destinationAddress,
  ]);

  // ========================================
  // ВЫБРАННЫЙ ТАРИФ
  // ========================================

  const selected = tariffs.find(
    (tariff) => tariff.name === selectedTariff
  )!;

  // ========================================
  // РАСЧЁТ СТОИМОСТИ
  // ========================================

  const estimatedPrice = routeSummary
    ? Math.ceil(
        selected.baseFare +
          routeSummary.distanceKm * selected.pricePerKm +
          routeSummary.trafficDelayMinutes *
            selected.trafficPricePerMinute
      )
    : null;

  // ========================================
  // ПРОВЕРКА ЗАКАЗА
  // ========================================

  const canOrder = Boolean(
    pickupPlace &&
      destinationPlace &&
      routeSummary &&
      estimatedPrice !== null
  );

  // ========================================
  // СБРОС ЗАКАЗА
  // ========================================

  function resetOrder() {
    setOrdered(false);
    setCreatedOrder(null);
    setPassengerDriverLocation(null);
    setActiveRoadPath(null);
    setTripStartedAtMs(null);
    setTripElapsedSeconds(0);
    setOrderError('');
    setCancelModalTarget(null);
    setSelectedCancelReasons([]);
    setCancelCustomComment('');
    setRatingModalOpen(false);
    setSubmittedRating(null);
    setSelectedTags([]);
    setRatingComment('');

    setPaymentResult(null);
    setPaymentError('');

    setCardError('');
    setLastFourDigits('');

    setCashNotice(false);
    setPaymentChoice('ELCART');
  }

  // ========================================
  // МОДАЛЬНОЕ ОКНО ОТМЕНЫ С ПРИЧИНАМИ
  // ========================================

  function openCancelModal(orderId: number, role: 'PASSENGER' | 'DRIVER') {
    setCancelModalTarget({ orderId, role });
    setSelectedCancelReasons([]);
    setCancelCustomComment('');
  }

  function toggleCancelReason(reason: string) {
    setSelectedCancelReasons((prev) =>
      prev.includes(reason)
        ? prev.filter((item) => item !== reason)
        : [...prev, reason]
    );
  }

  async function confirmCancelOrder() {
    if (!cancelModalTarget) return;

    const payload = {
      reasons: selectedCancelReasons,
      comment: cancelCustomComment.trim(),
    };

    if (cancelModalTarget.role === 'PASSENGER') {
      try {
        setCancelLoading(true);
        setOrderError('');

        const cancelled = await cancelOrder(cancelModalTarget.orderId, payload);
        setCreatedOrder({
          ...cancelled,
          status: 'CANCELLED',
          cancelReasons: cancelled.cancelReasons ?? payload.reasons,
          cancelComment: cancelled.cancelComment ?? payload.comment,
        });
        setPassengerDriverLocation(null);
        setActiveRoadPath(null);
        setCancelModalTarget(null);
      } catch (error) {
        setOrderError(
          error instanceof Error
            ? error.message
            : 'Не удалось отменить поездку'
        );
      } finally {
        setCancelLoading(false);
      }
    } else {
      try {
        setDriverActionLoading(true);
        setDriverError('');

        await cancelOrder(cancelModalTarget.orderId, payload);
        setActiveDriverOrder(null);
        setTripStartedAtMs(null);
        setTripElapsedSeconds(0);
        setCancelModalTarget(null);
        await loadDriverData();
      } catch (error) {
        setDriverError(
          error instanceof Error
            ? error.message
            : 'Не удалось отменить заказ'
        );
      } finally {
        setDriverActionLoading(false);
      }
    }
  }

  // ========================================
  // СОХРАНЕНИЕ ОЦЕНКИ ПОЕЗДКИ (API + LOCALSTORAGE)
  // ========================================

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag)
        ? prev.filter((item) => item !== tag)
        : [...prev, tag]
    );
  }

  async function handleSubmitRating() {
    if (!createdOrder) return;

    const record: TripRatingRecord = {
      orderId: createdOrder.id,
      rating: ratingValue,
      tags: selectedTags,
      comment: ratingComment.trim(),
      submittedAt: new Date().toISOString(),
    };

    try {
      setRatingSubmitting(true);
      await rateOrder(createdOrder.id, {
        rating: ratingValue,
        tags: selectedTags,
        comment: ratingComment.trim(),
      });
    } catch {
      // Если эндпоинт /rating на сервере ещё не добавлен, сохраняем локально
    } finally {
      setRatingSubmitting(false);
    }

    try {
      localStorage.setItem(
        `jolgo_trip_rating_${createdOrder.id}`,
        JSON.stringify(record)
      );
    } catch {
      // ignore storage errors
    }

    setSubmittedRating(record);
    setRatingModalOpen(false);
  }

  // ========================================
  // ПЕРЕВОД РОЛИ
  // ========================================

  function getRoleName(role: AuthResponse['role']): string {
    switch (role) {
      case 'PASSENGER':
        return 'Пассажир';

      case 'DRIVER':
        return 'Водитель';

      case 'ADMIN':
        return 'Администратор';

      default:
        return 'Не указана';
    }
  }

  // ========================================
  // УСПЕШНАЯ АВТОРИЗАЦИЯ
  // ========================================

  async function handleAuthSuccess(user: AuthResponse) {
    setCurrentUser(user);
    setAuthOpen(false);
    setOrderError('');

    if (user.role === 'PASSENGER') {
      try {
        const [methods, history] = await Promise.all([
          getPaymentMethods(),
          getPassengerHistory(),
        ]);
        setPaymentMethods(methods);

        const activePassengerOrder = history.find((order) =>
          ['SEARCHING', 'ACCEPTED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(
            order.status
          )
        );
        if (activePassengerOrder) {
          setCreatedOrder(activePassengerOrder);
          setOrdered(true);
        }
      } catch (error) {
        console.error('Ошибка загрузки данных пассажира:', error);
      }
    } else {
      resetOrder();
      setPaymentMethods([]);

      if (user.role === 'DRIVER') {
        setDriverPage('dashboard');
        await loadDriverData();
      }
    }
  }

  // ========================================
  // ЗАГРУЗКА ДАННЫХ КАБИНЕТА ВОДИТЕЛЯ
  // ========================================

  async function loadDriverData() {
    try {
      setDriverLoading(true);
      setDriverError('');

      const [available, history, serverRatings] = await Promise.all([
        getAvailableOrders(),
        getDriverHistory(),
        getDriverRatings().catch(() => null),
      ]);

      setAvailableOrders(available);
      setDriverHistory(history);
      setDriverServerRatings(serverRatings);

      const activeOrder = history.find((order) =>
        ['ACCEPTED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(
          order.status
        )
      );

      setActiveDriverOrder(activeOrder ?? null);
    } catch (error) {
      setDriverError(
        error instanceof Error
          ? error.message
          : 'Не удалось загрузить данные водителя'
      );
    } finally {
      setDriverLoading(false);
    }
  }

  // ========================================
  // ВЫПОЛНЕНИЕ ДЕЙСТВИЯ С ЗАКАЗОМ ВОДИТЕЛЕМ
  // ========================================

  async function handleDriverAction(
    action: 'accept' | 'arrived' | 'start' | 'complete',
    orderId: number
  ) {
    try {
      setDriverActionLoading(true);
      setDriverError('');

      let updatedOrder: OrderResponse;

      switch (action) {
        case 'accept':
          updatedOrder = await acceptOrder(orderId);
          setActiveDriverOrder(updatedOrder);
          break;

        case 'arrived':
          updatedOrder = await driverArrived(orderId);
          setActiveDriverOrder(updatedOrder);
          break;

        case 'start':
          updatedOrder = await startTrip(orderId);
          setActiveDriverOrder(updatedOrder);
          setTripStartedAtMs(Date.now());
          break;

        case 'complete':
          updatedOrder = await completeTrip(orderId);
          setActiveDriverOrder(null);
          setTripStartedAtMs(null);
          setTripElapsedSeconds(0);
          break;
      }

      await loadDriverData();
    } catch (error) {
      setDriverError(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить действие'
      );
    } finally {
      setDriverActionLoading(false);
    }
  }

  // ========================================
  // ЛИЧНЫЙ КАБИНЕТ
  // ========================================

  function handleProfileClick() {
    if (currentUser) {
      setProfileOpen(true);
    } else {
      setAuthOpen(true);
    }
  }

  // ========================================
  // ВЫХОД
  // ========================================

  function handleLogout() {
    logout();

    setCurrentUser(null);
    setProfileOpen(false);
    setPaymentMethods([]);
    setAvailableOrders([]);
    setDriverHistory([]);
    setDriverServerRatings(null);
    setActiveDriverOrder(null);
    setDriverPage('dashboard');
    setDriverError('');
    setDriverLocation(null);
    setDriverMapTarget(null);
    setDriverLocationError('');

    resetOrder();
  }

  // ========================================
  // СМЕНА АДРЕСОВ
  // ========================================

  function swapAddresses() {
    const oldPickup = pickup;
    const oldPickupPlace = pickupPlace;

    setPickup(destination);
    setDestination(oldPickup);

    setPickupPlace(destinationPlace);
    setDestinationPlace(oldPickupPlace);

    setRouteSummary(null);
    setTripRoadPoints([]);

    resetOrder();
  }

  // ========================================
  // ВЫБОР ТАРИФА
  // ========================================

  function handleTariffChange(name: string) {
    setSelectedTariff(name);
    resetOrder();
  }

  // ========================================
  // РАСЧЁТ МАРШРУТА
  // ========================================

  function handleRouteCalculated(
    route: RouteSummary | null
  ) {
    setRouteSummary(route);
    resetOrder();
  }

  // ========================================
  // СОЗДАНИЕ ЗАКАЗА
  // ========================================

  async function handleOrder() {
    setOrderError('');

    if (!currentUser) {
      setOrderError(
        'Сначала войдите в аккаунт пассажира'
      );

      setAuthOpen(true);
      return;
    }

    if (currentUser.role !== 'PASSENGER') {
      setOrderError(
        'Создавать заказы могут только пассажиры'
      );

      return;
    }

    if (
      !canOrder ||
      !pickupPlace ||
      !destinationPlace ||
      !routeSummary ||
      estimatedPrice === null
    ) {
      setOrderError(
        'Сначала выберите адреса и дождитесь расчёта маршрута'
      );

      return;
    }

    try {
      setOrderLoading(true);
      resetOrder();

      const order = await createOrder({
        pickupAddress: pickup,
        destinationAddress: destination,
        tariff: selectedTariff.toUpperCase(),
        price: estimatedPrice,
      });

      setCreatedOrder(order);
      setOrdered(true);

      try {
        const methods = await getPaymentMethods();
        setPaymentMethods(methods);
      } catch (error) {
        console.error(
          'Ошибка загрузки способов оплаты:',
          error
        );
      }
    } catch (error) {
      setOrderError(
        error instanceof Error
          ? error.message
          : 'Не удалось создать заказ'
      );

      console.error(error);
    } finally {
      setOrderLoading(false);
    }
  }

  // ========================================
  // ПРИВЯЗКА КАРТЫ
  // ========================================

  async function handleAddCard() {
    setCardError('');

    if (!/^\d{4}$/.test(lastFourDigits)) {
      setCardError(
        'Введите последние 4 цифры карты'
      );

      return;
    }

    try {
      setCardLoading(true);

      await addPaymentMethod({
        paymentProvider: paymentChoice as PaymentMethod,
        lastFourDigits,
      });

      const methods = await getPaymentMethods();

      setPaymentMethods(methods);
      setLastFourDigits('');
      setCardError('');
    } catch (error) {
      setCardError(
        error instanceof Error
          ? error.message
          : 'Не удалось привязать карту'
      );
    } finally {
      setCardLoading(false);
    }
  }

  // ========================================
  // ОПЛАТА КАРТОЙ
  // ========================================

  async function handlePayment(method: PaymentMethod) {
    if (!createdOrder) {
      setPaymentError('Сначала создайте заказ');
      return;
    }

    try {
      setPaymentLoading(true);
      setPaymentError('');

      const result = await createPayment(
        createdOrder.id,
        method
      );

      setPaymentResult(result);
    } catch (error) {
      setPaymentError(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить оплату'
      );
    } finally {
      setPaymentLoading(false);
    }
  }

  // ========================================
  // ВЫБОР НАЛИЧНЫХ
  // ========================================

  function handleCashPayment() {
    setCashNotice(true);
    setPaymentError('');
  }

  const driverDetails = extractDriverDetails(createdOrder);
  const driverRating = getDriverRatingSummary(
    driverHistory,
    driverServerRatings,
    currentUser
  );

  // ========================================
  // JSX
  // ========================================

  return (
    <div className="app">

      {/* HEADER */}

      <header className="header">

        <a className="logo" href="#">
          <div className="logo-icon">J</div>

          <span>
            JolGo <b>TAXI</b>
          </span>
        </a>

        <nav
          className={`navigation ${
            menuOpen ? 'menu-open' : ''
          }`}
        >

          <a
            className="nav-active"
            href="#home"
            onClick={() => setMenuOpen(false)}
          >
            Главная
          </a>

          <a
            href="#history"
            onClick={() => setMenuOpen(false)}
          >
            <History size={17} />
            История
          </a>

          <a
            href="#favorites"
            onClick={() => setMenuOpen(false)}
          >
            <Star size={17} />
            Избранное
          </a>

        </nav>

        <div className="header-actions">

          <button
            className="profile-button"
            type="button"
            onClick={handleProfileClick}
          >
            <UserRound size={18} />

            <span>
              {currentUser
                ? currentUser.fullName
                : 'Личный кабинет'}
            </span>
          </button>

          <button
            className="mobile-menu-button"
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Открыть меню"
          >
            <Menu size={22} />
          </button>

        </div>

      </header>

      {/* MAIN */}

      {currentUser?.role === 'ADMIN' ? (
        <AdminPanel onLogout={handleLogout} />
      ) : currentUser?.role === 'DRIVER' ? (

        // ========================================
        // КАБИНЕТ ВОДИТЕЛЯ
        // ========================================

        <main className="driver-layout" id="home">

          <section className="driver-heading">

            <div>
              <span className="eyebrow">
                JOLGO TAXI · DRIVER
              </span>

              <h1>
                {driverPage === 'history'
                  ? 'История поездок'
                  : driverPage === 'rating'
                    ? 'Рейтинг водителя'
                    : 'Кабинет водителя'}
              </h1>

              <p>
                {driverPage === 'history'
                  ? 'Все ваши поездки и их текущие статусы.'
                  : driverPage === 'rating'
                    ? 'Средний балл, статистика оценок и отзывы пассажиров.'
                    : `Здравствуйте, ${currentUser.fullName}. Здесь доступны заказы.`}
              </p>

              <div
                className="driver-rating-badge"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 8,
                }}
              >
                <Star
                  size={18}
                  fill="currentColor"
                  style={{ color: '#791F3B' }}
                />
                <strong>
                  {driverRating.ratingsCount > 0
                    ? `${driverRating.averageRating} / 5 (${driverRating.ratingsCount} оценок)`
                    : 'Рейтинг пока не сформирован'}
                </strong>
              </div>
            </div>

            <div className="driver-heading-actions">

              {driverPage !== 'dashboard' ? (

                <button
                  className="driver-refresh-button"
                  type="button"
                  onClick={() => setDriverPage('dashboard')}
                >
                  ← Назад в кабинет
                </button>

              ) : (

                <>
                  <button
                    className="driver-refresh-button"
                    type="button"
                    onClick={loadDriverData}
                    disabled={driverLoading || driverActionLoading}
                  >
                    <RefreshCw size={17} />
                    {driverLoading ? 'Обновляем...' : 'Обновить'}
                  </button>

                  <button
                    className="driver-refresh-button"
                    type="button"
                    onClick={() => setDriverPage('rating')}
                  >
                    <Star size={17} />
                    Рейтинг ({driverRating.ratingsCount > 0 ? driverRating.averageRating : '—'})
                  </button>

                  <button
                    className="driver-refresh-button"
                    type="button"
                    onClick={() => setDriverPage('history')}
                  >
                    <History size={17} />
                    История поездок ({driverHistory.length})
                  </button>
                </>

              )}

            </div>

          </section>

          {driverPage === 'rating' ? (

            // ========================================
            // ОТДЕЛЬНЫЙ РАЗДЕЛ РЕЙТИНГА ВОДИТЕЛЯ
            // ========================================

            <section className="driver-card driver-history-page">

              <div className="driver-card-heading">

                <div>
                  <span className="eyebrow">
                    РЕПУТАЦИЯ И ОТЗЫВЫ
                  </span>

                  <h2>
                    <Star size={21} />
                    Ваш рейтинг
                  </h2>
                </div>

                <span className="driver-count">
                  {driverRating.ratingsCount > 0
                    ? `${driverRating.averageRating} ★`
                    : '0 ★'}
                </span>

              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <div
                  style={{
                    background: '#FAF5F7',
                    borderRadius: 14,
                    padding: 18,
                    border: '1px solid #EFE2E6',
                  }}
                >
                  <small style={{ color: '#806D73' }}>СРЕДНИЙ РЕЙТИНГ</small>
                  <div
                    style={{
                      fontSize: 32,
                      fontWeight: 800,
                      color: '#4A1428',
                      marginTop: 6,
                    }}
                  >
                    {driverRating.ratingsCount > 0
                      ? `${driverRating.averageRating} / 5`
                      : 'Нет оценок'}
                  </div>
                  <div style={{ fontSize: 13, color: '#806D73', marginTop: 4 }}>
                    Всего оценок: {driverRating.ratingsCount}
                  </div>
                </div>

                <div
                  style={{
                    background: '#FAF5F7',
                    borderRadius: 14,
                    padding: 18,
                    border: '1px solid #EFE2E6',
                  }}
                >
                  <small style={{ color: '#806D73' }}>РАСПРЕДЕЛЕНИЕ ПО ЗВЁЗДАМ</small>
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = driverRating.starCounts[star] ?? 0;
                      const percent =
                        driverRating.ratingsCount > 0
                          ? Math.round((count / driverRating.ratingsCount) * 100)
                          : 0;
                      return (
                        <div
                          key={star}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 12,
                            color: '#4A1428',
                          }}
                        >
                          <span style={{ width: 28, fontWeight: 700 }}>{star} ★</span>
                          <div
                            style={{
                              flex: 1,
                              height: 8,
                              borderRadius: 999,
                              background: '#E8D8DD',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${percent}%`,
                                height: '100%',
                                background: '#791F3B',
                              }}
                            />
                          </div>
                          <span style={{ width: 24, textAlign: 'right' }}>{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {driverRating.reviews.length === 0 ? (

                <p className="driver-empty">
                  Оценок пока нет. Они появятся после того, как пассажиры оценят завершённые поездки.
                </p>

              ) : (

                <div className="driver-history-list">

                  {driverRating.reviews.map((rev, idx) => (

                    <article
                      className="driver-history-item"
                      key={`${rev.orderId}-${idx}`}
                    >

                      <div>
                        <strong>
                          Заказ №{rev.orderId} · {rev.rating} / 5 ★
                        </strong>

                        {rev.tags.length > 0 && (
                          <span>
                            Отметки: {rev.tags.join(', ')}
                          </span>
                        )}

                        {rev.comment && (
                          <span>
                            Комментарий: {rev.comment}
                          </span>
                        )}
                      </div>

                      <div className="driver-history-meta">
                        <small>
                          {RATING_LABELS[rev.rating] ?? 'Оценка'}
                        </small>
                      </div>

                    </article>

                  ))}

                </div>

              )}

            </section>

          ) : driverPage === 'history' ? (

            // ========================================
            // ИСТОРИЯ ПОЕЗДОК
            // ========================================

            <section className="driver-card driver-history-page">

              <div className="driver-card-heading">

                <div>
                  <span className="eyebrow">
                    ВАША АКТИВНОСТЬ
                  </span>

                  <h2>
                    <History size={21} />
                    История поездок
                  </h2>
                </div>

                <span className="driver-count">
                  {driverHistory.length}
                </span>

              </div>

              {driverLoading ? (

                <p className="driver-empty">
                  Загружаем историю...
                </p>

              ) : driverHistory.length === 0 ? (

                <p className="driver-empty">
                  У вас пока нет поездок. Принятые и завершённые заказы появятся здесь.
                </p>

              ) : (

                <div className="driver-history-list">

                  {driverHistory.map((order) => (

                    <article
                      className="driver-history-item"
                      key={order.id}
                    >

                      <div>
                        <strong>
                          Заказ №{order.id}
                        </strong>

                        <span>
                          {order.pickupAddress}
                          {' → '}
                          {order.destinationAddress}
                        </span>

                        {order.status === 'CANCELLED' &&
                          ((order.cancelReasons && order.cancelReasons.length > 0) ||
                            order.cancelComment) && (
                            <span>
                              Причина отмены:{' '}
                              {[
                                ...(order.cancelReasons ?? []),
                                ...(order.cancelComment ? [order.cancelComment] : []),
                              ].join(' · ')}
                            </span>
                          )}
                      </div>

                      <div className="driver-history-meta">
                        <strong>
                          {order.price} сом
                        </strong>

                        <small>
                          {order.status}
                        </small>
                      </div>

                    </article>

                  ))}

                </div>

              )}

            </section>

          ) : (

            <>

              {driverError && (
                <div className="error-message driver-message">
                  {driverError}
                </div>
              )}

              {/* ТЕКУЩАЯ ПОЕЗДКА */}

              {activeDriverOrder && (

                <section className="driver-card driver-active-card">

                  <div className="driver-card-heading">

                    <div>
                      <span className="eyebrow">
                        ТЕКУЩАЯ ПОЕЗДКА
                      </span>

                      <h2>
                        Заказ №{activeDriverOrder.id}
                      </h2>
                    </div>

                    <span className="driver-status">
                      {activeDriverOrder.status}
                    </span>

                  </div>

                  <div className="driver-route">

                    <div className="driver-route-point">

                      <span className="driver-dot pickup-dot" />

                      <div>
                        <small>МЕСТО ПОДАЧИ</small>

                        <strong>
                          {activeDriverOrder.pickupAddress}
                        </strong>
                      </div>

                    </div>

                    <div className="driver-route-point">

                      <span className="driver-dot destination-dot" />

                      <div>
                        <small>ПУНКТ НАЗНАЧЕНИЯ</small>

                        <strong>
                          {activeDriverOrder.destinationAddress}
                        </strong>
                      </div>

                    </div>

                  </div>

                  <div className="driver-order-details">

                    <div>
                      <small>Пассажир</small>
                      <strong>
                        {activeDriverOrder.passengerName}
                      </strong>
                    </div>

                    <div>
                      <small>Телефон</small>

                      <a href={`tel:${activeDriverOrder.passengerPhone}`}>
                        <Phone size={14} />
                        {activeDriverOrder.passengerPhone}
                      </a>
                    </div>

                    <div>
                      <small>Тариф</small>
                      <strong>
                        {activeDriverOrder.tariff}
                      </strong>
                    </div>

                    <div>
                      <small>Стоимость</small>
                      <strong>
                        {activeDriverOrder.price} сом
                      </strong>
                    </div>

                  </div>

                  {/* КАРТА ВОДИТЕЛЯ */}

                  <div className="driver-map-section">

                    <div className="driver-map-heading">

                      <strong>
                        {activeDriverOrder.status === 'ACCEPTED'
                          ? 'Маршрут до пассажира'
                          : 'Маршрут до пункта назначения'}
                      </strong>

                      <span>
                        {driverMapLoading
                          ? 'Определяем адрес...'
                          : driverLocation
                            ? 'GPS активен'
                            : 'Ожидаем GPS'}
                      </span>

                    </div>

                    {driverLocationError && (
                      <div className="error-message driver-map-message">
                        {driverLocationError}
                      </div>
                    )}

                    {driverLocation && driverMapTarget ? (

                      <div className="driver-map-frame">
                        <MapView
                          pickup={driverLocation}
                          destination={driverMapTarget}
                        />
                      </div>

                    ) : (

                      <div className="driver-map-placeholder">

                        <MapPin size={26} />

                        <strong>
                          {!driverLocation
                            ? 'Нужно разрешить доступ к геолокации'
                            : 'Определяем координаты адреса заказа'}
                        </strong>

                        <span>
                          Разрешите браузеру использовать местоположение и подождите загрузки карты.
                        </span>

                      </div>

                    )}

                  </div>

                  {/* ДЕЙСТВИЯ ВОДИТЕЛЯ */}

                  <div className="driver-actions">

                    {activeDriverOrder.status === 'ACCEPTED' && (

                      <button
                        className="driver-primary-button"
                        type="button"
                        disabled={driverActionLoading}
                        onClick={() =>
                          handleDriverAction(
                            'arrived',
                            activeDriverOrder.id
                          )
                        }
                      >
                        <MapPin size={17} />
                        Я прибыл
                      </button>

                    )}

                    {activeDriverOrder.status === 'DRIVER_ARRIVED' && (

                      <button
                        className="driver-primary-button"
                        type="button"
                        disabled={driverActionLoading}
                        onClick={() =>
                          handleDriverAction(
                            'start',
                            activeDriverOrder.id
                          )
                        }
                      >
                        <Play size={17} />
                        Начать поездку
                      </button>

                    )}

                    {activeDriverOrder.status === 'IN_PROGRESS' && (

                      <button
                        className="driver-primary-button"
                        type="button"
                        disabled={driverActionLoading}
                        onClick={() =>
                          handleDriverAction(
                            'complete',
                            activeDriverOrder.id
                          )
                        }
                      >
                        <CheckCircle2 size={17} />
                        Завершить поездку
                      </button>

                    )}

                    {['ACCEPTED', 'DRIVER_ARRIVED'].includes(
                      activeDriverOrder.status
                    ) && (

                      <button
                        className="driver-refresh-button"
                        type="button"
                        disabled={driverActionLoading}
                        onClick={() =>
                          openCancelModal(activeDriverOrder.id, 'DRIVER')
                        }
                      >
                        <XCircle size={17} />
                        Отменить заказ
                      </button>

                    )}

                    {driverActionLoading && (
                      <span>Обрабатываем...</span>
                    )}

                  </div>

                </section>

              )}

              {/* СВОБОДНЫЕ ЗАКАЗЫ */}

              {!activeDriverOrder && (

                <section className="driver-card">

                  <div className="driver-card-heading">

                    <div>
                      <span className="eyebrow">
                        ДОСТУПНЫЕ ЗАКАЗЫ
                      </span>

                      <h2>
                        Заказы поблизости
                      </h2>
                    </div>

                    <span className="driver-count">
                      {availableOrders.length}
                    </span>

                  </div>

                  {driverLoading ? (

                    <p className="driver-empty">
                      Загружаем заказы...
                    </p>

                  ) : availableOrders.length === 0 ? (

                    <div className="driver-empty">

                      <CarFront size={30} />

                      <strong>
                        Пока нет свободных заказов
                      </strong>

                      <span>
                        Новые заказы появятся здесь.
                        Нажмите «Обновить», чтобы проверить ещё раз.
                      </span>

                    </div>

                  ) : (

                    <div className="driver-orders-list">

                      {availableOrders.map((order) => (

                        <article
                          className="driver-order-card"
                          key={order.id}
                        >

                          <div className="driver-order-top">
                            <strong>
                              Заказ №{order.id}
                            </strong>

                            <span>
                              {order.price} сом
                            </span>
                          </div>

                          <div className="driver-route compact-route">

                            <div className="driver-route-point">

                              <span className="driver-dot pickup-dot" />

                              <div>
                                <small>ОТКУДА</small>
                                <strong>
                                  {order.pickupAddress}
                                </strong>
                              </div>

                            </div>

                            <div className="driver-route-point">

                              <span className="driver-dot destination-dot" />

                              <div>
                                <small>КУДА</small>
                                <strong>
                                  {order.destinationAddress}
                                </strong>
                              </div>

                            </div>

                          </div>

                          <div className="driver-order-bottom">

                            <span>
                              {order.tariff}
                            </span>

                            <button
                              className="driver-primary-button"
                              type="button"
                              disabled={
                                driverActionLoading ||
                                Boolean(activeDriverOrder)
                              }
                              onClick={() =>
                                handleDriverAction('accept', order.id)
                              }
                            >
                              Принять заказ
                            </button>

                          </div>

                        </article>

                      ))}

                    </div>

                  )}

                </section>

              )}

            </>

          )}

        </main>

      ) : (

        // ========================================
        // КАБИНЕТ ПАССАЖИРА
        // ========================================

        <main className="main-layout" id="home">

          {/* LEFT PANEL */}

          <section className="booking-panel">

            <div className="welcome">

              <span className="eyebrow">
                PREMIUM MOBILITY · BISHKEK
              </span>

              <h1>
                Ваша поездка.
                <br />
                Ваши правила.
              </h1>

              <p>
                Комфортные поездки по Бишкеку
                начинаются здесь.
              </p>

            </div>

            {/* BOOKING CARD */}

            <div className="booking-card">

              <div className="card-heading">

                <div>
                  <span className="eyebrow">
                    BOOK A RIDE
                  </span>

                  <h2>
                    Куда направимся?
                  </h2>
                </div>

                <div className="heading-icon">
                  <CarFront size={23} />
                </div>

              </div>

              {/* ADDRESS INPUTS */}

              <div className="address-fields">

                <div className="address-marker pickup-marker" />

                <AddressAutocomplete
                  label="ОТКУДА"
                  placeholder="Например, проспект Чуй"
                  value={pickup}
                  onChange={(value) => {
                    setPickup(value);
                    setPickupPlace(null);
                    setRouteSummary(null);
                    setTripRoadPoints([]);
                    resetOrder();
                  }}
                  onSelect={(place) => {
                    setPickup(place.label);
                    setPickupPlace(place);
                    setRouteSummary(null);
                    setTripRoadPoints([]);
                    resetOrder();
                  }}
                />

                <button
                  className="swap-button"
                  type="button"
                  title="Поменять адреса"
                  onClick={swapAddresses}
                >
                  <ArrowLeftRight size={18} />
                </button>

                <div className="address-marker destination-marker" />

                <AddressAutocomplete
                  label="КУДА"
                  placeholder="Например, площадь Ала-Тоо"
                  value={destination}
                  onChange={(value) => {
                    setDestination(value);
                    setDestinationPlace(null);
                    setRouteSummary(null);
                    setTripRoadPoints([]);
                    resetOrder();
                  }}
                  onSelect={(place) => {
                    setDestination(place.label);
                    setDestinationPlace(place);
                    setRouteSummary(null);
                    setTripRoadPoints([]);
                    resetOrder();
                  }}
                />

              </div>

              {/* TARIFFS */}

              <div className="section-heading">
                <h3>Выберите автомобиль</h3>
                <span>3 класса</span>
              </div>

              <div className="tariff-list">

                {tariffs.map((tariff) => (

                  <button
                    key={tariff.name}
                    type="button"
                    className={`tariff-option ${
                      selectedTariff === tariff.name
                        ? 'tariff-selected'
                        : ''
                    }`}
                    onClick={() =>
                      handleTariffChange(tariff.name)
                    }
                  >

                    <span className="car-emoji">
                      {tariff.icon}
                    </span>

                    <span className="tariff-info">
                      <b>{tariff.name}</b>

                      <small>
                        {tariff.description}
                      </small>
                    </span>

                    <span className="tariff-price">
                      Посадка {tariff.baseFare} сом
                    </span>

                  </button>

                ))}

              </div>

              {/* TRIP INFORMATION */}

              <div className="trip-info">

                <div>
                  <Clock3 size={19} />

                  <span>
                    <small>
                      {createdOrder?.status === 'IN_PROGRESS'
                        ? 'Время в дороге'
                        : 'Время в пути'}
                    </small>

                    <b>
                      {createdOrder?.status === 'IN_PROGRESS'
                        ? formatElapsedDuration(tripElapsedSeconds)
                        : routeSummary
                          ? `${routeSummary.durationMinutes} мин`
                          : 'Ожидаем маршрут'}
                    </b>
                  </span>
                </div>

                <div>
                  <Wallet size={19} />

                  <span>
                    <small>Способ оплаты</small>

                    <b>
                      {paymentMethods.length > 0
                        ? paymentMethods[0].paymentProvider
                        : 'На выбор'}
                    </b>
                  </span>
                </div>

              </div>

              {/* ROUTE DETAILS */}

              {routeSummary && (

                <div className="price-summary">

                  <span>Расстояние</span>

                  <b>
                    {routeSummary.distanceKm.toFixed(1)} км
                  </b>

                  <span>Без пробок</span>

                  <b>
                    {routeSummary.noTrafficDurationMinutes} мин
                  </b>

                  <span>Задержка из-за пробок</span>

                  <b>
                    {routeSummary.trafficDelayMinutes} мин
                  </b>

                </div>

              )}

              {/* PRICE BREAKDOWN */}

              {routeSummary && (

                <div className="price-summary">

                  <span>Посадка</span>

                  <b>
                    {selected.baseFare} сом
                  </b>

                  <span>
                    Расстояние ({routeSummary.distanceKm.toFixed(1)} км)
                  </span>

                  <b>
                    {(
                      routeSummary.distanceKm *
                      selected.pricePerKm
                    ).toFixed(1)} сом
                  </b>

                  <span>Доплата за пробки</span>

                  <b>
                    {(
                      routeSummary.trafficDelayMinutes *
                      selected.trafficPricePerMinute
                    ).toFixed(1)} сом
                  </b>

                </div>

              )}

              {/* TOTAL PRICE */}

              <div className="price-summary">

                <span>Предварительная стоимость</span>

                <b>
                  {estimatedPrice !== null
                    ? `${estimatedPrice} сом`
                    : 'Ожидаем маршрут'}
                </b>

              </div>

              {/* WAITING INFORMATION */}

              <div className="trip-info">

                <div>
                  <Clock3 size={19} />

                  <span>
                    <small>Бесплатное ожидание</small>
                    <b>{FREE_WAITING_MINUTES} минуты</b>
                  </span>
                </div>

                <div>
                  <Wallet size={19} />

                  <span>
                    <small>Далее за минуту</small>

                    <b>
                      {selected.waitingPricePerMinute} сом
                    </b>
                  </span>
                </div>

              </div>

              {/* ORDER BUTTON */}

              <button
                className="order-button"
                type="button"
                disabled={!canOrder || orderLoading}
                onClick={handleOrder}
              >
                <CarFront size={20} />

                {orderLoading
                  ? 'Создаём заказ...'
                  : 'Заказать такси'}
              </button>

              {/* ORDER ERROR */}

              {orderError && (
                <div className="error-message">
                  {orderError}
                </div>
              )}

              {/* ORDER STATUS AND PAYMENT */}

              {ordered && createdOrder && (

                <div className="payment-section">

                  {createdOrder.status === 'CANCELLED' ? (

                    <div className="error-message">
                      <div>
                        <strong>Поездка отменена</strong>
                        <br />
                        Номер заказа: #{createdOrder.id}
                        {((createdOrder.cancelReasons &&
                          createdOrder.cancelReasons.length > 0) ||
                          createdOrder.cancelComment) && (
                          <>
                            <br />
                            <b>Причины:</b>{' '}
                            {[
                              ...(createdOrder.cancelReasons ?? []),
                              ...(createdOrder.cancelComment
                                ? [createdOrder.cancelComment]
                                : []),
                            ].join(' · ')}
                          </>
                        )}
                      </div>

                      <button
                        className="payment-confirm-button"
                        type="button"
                        style={{ width: '100%', marginTop: 10 }}
                        onClick={resetOrder}
                      >
                        Заказать заново
                      </button>
                    </div>

                  ) : (

                    <>

                      <div className="success-message">
                        <ShieldCheck size={18} />

                        <span>
                          Заказ успешно создан!
                          <br />
                          Номер заказа: #{createdOrder.id}
                          <br />
                          Статус: {createdOrder.status}
                          <br />
                          Стоимость: {createdOrder.price} сом
                          {createdOrder.status === 'IN_PROGRESS' && (
                            <>
                              <br />
                              В пути уже: {formatElapsedDuration(tripElapsedSeconds)}
                            </>
                          )}
                        </span>
                      </div>

                      {/* КНОПКА ОТМЕНЫ ПОЕЗДКИ ДЛЯ ПАССАЖИРА */}

                      {['SEARCHING', 'ACCEPTED', 'DRIVER_ARRIVED'].includes(
                        createdOrder.status
                      ) && (

                        <button
                          className="profile-logout"
                          type="button"
                          disabled={cancelLoading}
                          style={{
                            width: '100%',
                            marginTop: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                          }}
                          onClick={() => openCancelModal(createdOrder.id, 'PASSENGER')}
                        >
                          <XCircle size={17} />
                          {cancelLoading ? 'Отменяем поездку...' : 'Отменить поездку'}
                        </button>

                      )}

                      {/* ОЦЕНКА ПОСЛЕ ЗАВЕРШЕНИЯ ПОЕЗДКИ */}

                      {createdOrder.status === 'COMPLETED' && (

                        <div className="card-binding">
                          <h3>Как вам поездка?</h3>

                          {submittedRating ? (
                            <p>
                              Спасибо за отзыв! Вы поставили{' '}
                              <b>{submittedRating.rating} из 5 ★</b>
                              {submittedRating.tags.length > 0 && (
                                <>
                                  <br />
                                  <b>Отметки:</b>{' '}
                                  {submittedRating.tags.join(', ')}
                                </>
                              )}
                              {submittedRating.comment && (
                                <>
                                  <br />
                                  <b>Комментарий:</b> {submittedRating.comment}
                                </>
                              )}
                            </p>
                          ) : (
                            <>
                              <p>
                                Оцените качество поездки и работу водителя.
                              </p>
                              <button
                                className="payment-confirm-button"
                                type="button"
                                onClick={() => setRatingModalOpen(true)}
                              >
                                Оценить поездку
                              </button>
                            </>
                          )}
                        </div>

                      )}

                      {/* ДАННЫЕ ВОДИТЕЛЯ ДЛЯ КЛИЕНТА */}

                      {['ACCEPTED', 'DRIVER_ARRIVED', 'IN_PROGRESS'].includes(
                        createdOrder.status
                      ) && (

                        <div className="card-binding">
                          <h3>Ваш водитель</h3>
                          <p>
                            <b>Имя:</b> {driverDetails.name}
                            <br />
                            <b>Телефон:</b>{' '}
                            {driverDetails.phone ? (
                              <a href={`tel:${driverDetails.phone}`}>
                                {driverDetails.phone}
                              </a>
                            ) : (
                              'Не указан'
                            )}
                            <br />
                            <b>Автомобиль:</b> {driverDetails.carModel}
                            <br />
                            <b>Цвет:</b> {driverDetails.carColor}
                            <br />
                            <b>Госномер:</b> {driverDetails.carNumber}
                            {createdOrder.status === 'IN_PROGRESS' && (
                              <>
                                <br />
                                <b>Время в дороге:</b> {formatElapsedDuration(tripElapsedSeconds)}
                              </>
                            )}
                          </p>
                        </div>

                      )}

                      {/* PAYMENT RESULT */}

                      {paymentResult ? (

                        <div className="success-message">
                          <ShieldCheck size={18} />

                          <span>
                            Оплата успешно выполнена!
                            <br />
                            Номер платежа: #{paymentResult.paymentId}
                            <br />
                            Сумма: {paymentResult.amount} сом
                            <br />
                            Статус: {paymentResult.status}
                          </span>
                        </div>

                      ) : (

                        <div className="card-binding">

                          <h3>Способ оплаты</h3>

                          <p>
                            Выберите удобный способ оплаты поездки.
                          </p>

                          {/* PAYMENT OPTIONS */}

                          <div className="payment-options">

                            <button
                              type="button"
                              className={`payment-option ${
                                paymentChoice === 'ELCART'
                                  ? 'payment-option-active'
                                  : ''
                              }`}
                              onClick={() => {
                                setPaymentChoice('ELCART');
                                setCashNotice(false);
                                setPaymentError('');
                              }}
                            >
                              <span className="payment-option-icon">
                                <Wallet size={24} />
                              </span>

                              <strong>ELCART</strong>
                              <small>Банковская карта</small>
                            </button>

                            <button
                              type="button"
                              className={`payment-option ${
                                paymentChoice === 'MBANK'
                                  ? 'payment-option-active'
                                  : ''
                              }`}
                              onClick={() => {
                                setPaymentChoice('MBANK');
                                setCashNotice(false);
                                setPaymentError('');
                              }}
                            >
                              <span className="payment-option-icon">
                                <Wallet size={24} />
                              </span>

                              <strong>MBANK</strong>
                              <small>Банковская карта</small>
                            </button>

                            <button
                              type="button"
                              className={`payment-option ${
                                paymentChoice === 'CASH'
                                  ? 'payment-option-active'
                                  : ''
                              }`}
                              onClick={() => {
                                setPaymentChoice('CASH');
                                setCashNotice(false);
                                setPaymentError('');
                              }}
                            >
                              <span className="payment-option-icon">
                                <Wallet size={24} />
                              </span>

                              <strong>Наличные</strong>
                              <small>Оплата водителю</small>
                            </button>

                          </div>

                          {/* CASH PAYMENT */}

                          {paymentChoice === 'CASH' && (

                            <div className="cash-payment">

                              <div className="cash-payment-info">
                                <Wallet size={24} />

                                <div>
                                  <strong>
                                    Оплата наличными
                                  </strong>

                                  <p>
                                    Передайте водителю{' '}
                                    {createdOrder.price} сом после поездки.
                                  </p>
                                </div>
                              </div>

                              {cashNotice ? (

                                <div className="cash-confirmation">
                                  <ShieldCheck size={18} />
                                  Выбрана оплата наличными водителю.
                                </div>

                              ) : (

                                <button
                                  className="payment-confirm-button"
                                  type="button"
                                  onClick={handleCashPayment}
                                >
                                  Подтвердить оплату наличными
                                </button>

                              )}

                            </div>

                          )}

                          {/* CARD PAYMENT */}

                          {(paymentChoice === 'ELCART' ||
                            paymentChoice === 'MBANK') && (

                            <>

                              {paymentMethods.some(
                                (method) =>
                                  method.paymentProvider === paymentChoice
                              ) ? (

                                <div className="saved-card">

                                  {paymentMethods
                                    .filter(
                                      (method) =>
                                        method.paymentProvider === paymentChoice
                                    )
                                    .map((method) => (

                                      <div
                                        key={method.id}
                                        className="saved-card-content"
                                      >

                                        <div>
                                          <strong>
                                            {method.paymentProvider}
                                          </strong>

                                          <p>
                                            •••• {method.lastFourDigits}
                                          </p>

                                          {method.isDefault && (
                                            <small>
                                              Основная карта
                                            </small>
                                          )}
                                        </div>

                                        <button
                                          className="payment-confirm-button"
                                          type="button"
                                          disabled={paymentLoading}
                                          onClick={() =>
                                            handlePayment(
                                              method.paymentProvider
                                            )
                                          }
                                        >
                                          {paymentLoading
                                            ? 'Оплачиваем...'
                                            : `Оплатить ${createdOrder.price} сом`}
                                        </button>

                                      </div>

                                    ))}

                                </div>

                              ) : (

                                <div className="card-form">

                                  <h4>
                                    Привязать карту {paymentChoice}
                                  </h4>

                                  <p>
                                    Введите только последние 4 цифры карты.
                                  </p>

                                  <label htmlFor="last-four-digits">
                                    Последние 4 цифры
                                  </label>

                                  <input
                                    id="last-four-digits"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={4}
                                    placeholder="1234"
                                    value={lastFourDigits}
                                    onChange={(event) =>
                                      setLastFourDigits(
                                        event.target.value
                                          .replace(/\D/g, '')
                                          .slice(0, 4)
                                      )
                                    }
                                  />

                                  {cardError && (
                                    <div className="error-message">
                                      {cardError}
                                    </div>
                                  )}

                                  <button
                                    className="payment-confirm-button"
                                    type="button"
                                    disabled={cardLoading}
                                    onClick={handleAddCard}
                                  >
                                    {cardLoading
                                      ? 'Привязываем...'
                                      : 'Привязать карту'}
                                  </button>

                                </div>

                              )}

                            </>

                          )}

                          {paymentError && (
                            <div className="error-message">
                              {paymentError}
                            </div>
                          )}

                        </div>

                      )}

                    </>

                  )}

                </div>

              )}

              {!canOrder && (

                <p className="form-hint">
                  Выберите адрес отправления
                  и адрес назначения из подсказок.
                  Дождитесь расчёта маршрута.
                </p>

              )}

            </div>

            {/* SECURITY */}

            <div className="security-note">
              <ShieldCheck size={19} />

              <span>
                Безопасность и комфорт

                <small>
                  Каждая поездка под контролем
                </small>
              </span>
            </div>

          </section>

          {/* MAP */}

          <section className="map-section">

            <MapView
              pickup={pickupPlace}
              destination={destinationPlace}
              driverLocation={passengerDriverLocation}
              driverPopupText={getDriverPopupMessage(createdOrder?.status)}
              roadPathOverride={activeRoadPath}
              isSearching={createdOrder?.status === 'SEARCHING'}
              onRouteCalculated={handleRouteCalculated}
              onRoutePathReady={(coords) => {
                if (coords.length >= 2) {
                  setTripRoadPoints(coords);
                }
              }}
            />

            <div className="map-bottom-card">

              <div className="map-location-icon">
                <Navigation size={20} />
              </div>

              <div>
                <b>Исследуйте Бишкек</b>

                <small>
                  Выберите удобный маршрут
                </small>
              </div>

              <MapPin
                size={20}
                className="map-pin-icon"
              />

            </div>

            <div className="map-rating">

              <Star
                size={16}
                fill="currentColor"
              />

              <span>JolGo Taxi</span>

              <small>Premium service</small>

            </div>

          </section>

        </main>

      )}

      {/* FOOTER */}

      <footer className="footer">

        <span>© 2026 JolGo Taxi</span>
        <span>Ваш город. Ваш комфорт.</span>
        <span>Бишкек, Кыргызстан</span>

      </footer>

      {/* МОДАЛЬНОЕ ОКНО ОТМЕНЫ С ВЫБОРОМ ПРИЧИН */}

      {cancelModalTarget && (

        <div
          className="profile-overlay"
          onClick={() => setCancelModalTarget(null)}
        >

          <div
            className="profile-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              className="profile-close"
              type="button"
              onClick={() => setCancelModalTarget(null)}
              aria-label="Закрыть"
            >
              ×
            </button>

            <div className="profile-avatar">
              <XCircle size={30} />
            </div>

            <h2>Причина отмены</h2>

            <p style={{ marginTop: 6, color: '#806D73', fontSize: 14 }}>
              Выберите одну или несколько причин отмены заказа №{cancelModalTarget.orderId}:
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                justifyContent: 'center',
                margin: '16px 0',
              }}
            >
              {(cancelModalTarget.role === 'PASSENGER'
                ? PASSENGER_CANCEL_REASONS
                : DRIVER_CANCEL_REASONS
              ).map((reason) => {
                const picked = selectedCancelReasons.includes(reason);
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => toggleCancelReason(reason)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: 999,
                      border: picked ? '1px solid #791F3B' : '1px solid #E5D5DA',
                      background: picked ? '#791F3B' : '#FAF5F7',
                      color: picked ? '#ffffff' : '#4A1428',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {reason}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              placeholder="Другая причина или комментарий (необязательно)..."
              value={cancelCustomComment}
              onChange={(event) => setCancelCustomComment(event.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #E2D1D7',
                fontFamily: 'inherit',
                fontSize: 13,
                marginBottom: 14,
                resize: 'vertical',
              }}
            />

            <button
              className="profile-logout"
              type="button"
              disabled={
                cancelLoading ||
                driverActionLoading ||
                (selectedCancelReasons.length === 0 && !cancelCustomComment.trim())
              }
              style={{ width: '100%' }}
              onClick={confirmCancelOrder}
            >
              {cancelLoading || driverActionLoading
                ? 'Отменяем...'
                : 'Подтвердить отмену'}
            </button>

          </div>

        </div>

      )}

      {/* ОЦЕНКА ПОСЛЕ ЗАВЕРШЕНИЯ ПОЕЗДКИ */}

      {ratingModalOpen && createdOrder && (

        <div
          className="profile-overlay"
          onClick={() => setRatingModalOpen(false)}
        >

          <div
            className="profile-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              className="profile-close"
              type="button"
              onClick={() => setRatingModalOpen(false)}
              aria-label="Закрыть"
            >
              ×
            </button>

            <div className="profile-avatar">
              <Star size={30} />
            </div>

            <h2>Как вам поездка?</h2>

            <p style={{ marginTop: 6, color: '#806D73', fontSize: 14 }}>
              Заказ №{createdOrder.id} завершён. Поставьте рейтинг поездке:
            </p>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 8,
                margin: '16px 0 8px',
              }}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= ratingValue;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} звёзд`}
                    onClick={() => setRatingValue(star)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: 4,
                      color: active ? '#791F3B' : '#D7C4CA',
                    }}
                  >
                    <Star
                      size={32}
                      fill={active ? 'currentColor' : 'none'}
                    />
                  </button>
                );
              })}
            </div>

            <div style={{ fontWeight: 700, color: '#4A1428', marginBottom: 14 }}>
              {ratingValue} / 5 — {RATING_LABELS[ratingValue] ?? 'Отлично!'}
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                justifyContent: 'center',
                marginBottom: 14,
              }}
            >
              {QUICK_TAGS.map((tag) => {
                const picked = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: 999,
                      border: picked ? '1px solid #791F3B' : '1px solid #E5D5DA',
                      background: picked ? '#791F3B' : '#FAF5F7',
                      color: picked ? '#ffffff' : '#4A1428',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              placeholder="Комментарий к поездке (необязательно)..."
              value={ratingComment}
              onChange={(event) => setRatingComment(event.target.value)}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #E2D1D7',
                fontFamily: 'inherit',
                fontSize: 13,
                marginBottom: 14,
                resize: 'vertical',
              }}
            />

            <button
              className="payment-confirm-button"
              type="button"
              disabled={ratingSubmitting}
              style={{ width: '100%' }}
              onClick={handleSubmitRating}
            >
              {ratingSubmitting ? 'Отправляем...' : 'Отправить оценку'}
            </button>

          </div>

        </div>

      )}

      {/* AUTHORIZATION */}

      {authOpen && (
        <AuthModal
          onClose={() => setAuthOpen(false)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {/* PERSONAL ACCOUNT */}

      {profileOpen && currentUser && (

        <div
          className="profile-overlay"
          onClick={() => setProfileOpen(false)}
        >

          <div
            className="profile-modal"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              className="profile-close"
              type="button"
              onClick={() => setProfileOpen(false)}
              aria-label="Закрыть"
            >
              ×
            </button>

            <div className="profile-avatar">
              <UserRound size={32} />
            </div>

            <h2>Личный кабинет</h2>

            <div className="profile-details">

              <div className="profile-detail">
                <span>Имя пользователя</span>
                <strong>{currentUser.fullName}</strong>
              </div>

              <div className="profile-detail">
                <span>Номер телефона</span>
                <strong>{currentUser.phone}</strong>
              </div>

              <div className="profile-detail">
                <span>Роль</span>

                <strong>
                  {getRoleName(currentUser.role)}
                </strong>
              </div>

            </div>

            <button
              className="profile-logout"
              type="button"
              onClick={handleLogout}
            >
              Выйти из аккаунта
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

export default App;