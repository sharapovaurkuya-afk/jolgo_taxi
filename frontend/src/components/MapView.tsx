import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Marker,
  Popup,
  ZoomControl,
  Polyline,
  useMap,
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';
import type { Place } from './AddressAutocomplete';

export type RouteSummary = {
  distanceKm: number;
  durationMinutes: number;
  trafficDelayMinutes: number;
  noTrafficDurationMinutes: number;
};

type RouteData = RouteSummary & {
  coordinates: [number, number][];
};

type NearbyTaxi = {
  id: string;
  label: string;
  lat: number;
  lon: number;
  etaMinutes: number;
  distanceKm: number;
};

type Props = {
  pickup: Place | null;
  destination: Place | null;
  driverLocation?: Place | null;
  driverPopupText?: string;
  roadPathOverride?: [number, number][] | null;
  isSearching?: boolean;
  onRouteCalculated?: (route: RouteSummary | null) => void;
  onRoutePathReady?: (coordinates: [number, number][]) => void;
};

const API_KEY = import.meta.env.VITE_TOMTOM_API_KEY;

const ROUTE_URL =
  'https://api.tomtom.com/routing/1/calculateRoute/';

const TRAFFIC_TILE_URL =
  'https://api.tomtom.com/maps/orbis/traffic/tile/flow/{z}/{x}/{y}.png';

const taxiMarkerIcon = L.divIcon({
  className: 'jolgo-taxi-div-icon',
  html: `<div style="
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #4A1428;
    border: 2.5px solid #ffffff;
    box-shadow: 0 4px 14px rgba(74, 20, 40, 0.35);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 19px;
    line-height: 1;
    transform: translate(-18px, -18px);
  ">🚕</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const nearbyTaxiIcon = L.divIcon({
  className: 'jolgo-nearby-taxi-icon',
  html: `<div style="
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid #8B3450;
    box-shadow: 0 3px 10px rgba(74, 20, 40, 0.2);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    line-height: 1;
    transform: translate(-14px, -14px);
  ">🚕</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function generateNearbyTaxis(pickup: Place): NearbyTaxi[] {
  const offsets: {
    id: string;
    label: string;
    dLat: number;
    dLon: number;
    speedKmh: number;
  }[] = [
    { id: 'taxi-1', label: 'Авто рядом · Standard', dLat: 0.0042, dLon: 0.0055, speedKmh: 26 },
    { id: 'taxi-2', label: 'Авто рядом · Comfort', dLat: -0.0058, dLon: 0.0048, speedKmh: 24 },
    { id: 'taxi-3', label: 'Авто рядом · Standard', dLat: 0.0064, dLon: -0.0052, speedKmh: 25 },
    { id: 'taxi-4', label: 'Авто рядом · Business', dLat: -0.0045, dLon: -0.0071, speedKmh: 27 },
  ];

  return offsets.map((item) => {
    const lat = pickup.lat + item.dLat;
    const lon = pickup.lon + item.dLon;
    const roadFactor = 1.3;
    const distanceKm = Number(
      (haversineDistance(pickup.lat, pickup.lon, lat, lon) * roadFactor).toFixed(1)
    );
    const etaMinutes = Math.max(
      1,
      Math.round((distanceKm / item.speedKmh) * 60)
    );

    return {
      id: item.id,
      label: item.label,
      lat,
      lon,
      etaMinutes,
      distanceKm,
    };
  });
}

function MapUpdater({
  route,
  pickup,
  destination,
  driverLocation,
}: {
  route: RouteData | null;
  pickup: Place | null;
  destination: Place | null;
  driverLocation?: Place | null;
}) {
  const map = useMap();
  const centeredOnDriverRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => window.clearTimeout(timer);
  }, [map, route, pickup, destination, driverLocation]);

  useEffect(() => {
    if (!driverLocation) {
      centeredOnDriverRef.current = false;
    }
  }, [driverLocation]);

  useEffect(() => {
    if (driverLocation && !centeredOnDriverRef.current) {
      centeredOnDriverRef.current = true;
      map.setView([driverLocation.lat, driverLocation.lon], 15);
    } else if (!driverLocation && route && route.coordinates.length > 0) {
      map.fitBounds(route.coordinates, {
        padding: [65, 65],
        maxZoom: 16,
      });
    } else if (!driverLocation && pickup && destination) {
      map.fitBounds(
        [
          [pickup.lat, pickup.lon],
          [destination.lat, destination.lon],
        ],
        { padding: [65, 65] }
      );
    } else if (!driverLocation && pickup) {
      map.setView([pickup.lat, pickup.lon], 15);
    } else if (!driverLocation && destination) {
      map.setView([destination.lat, destination.lon], 15);
    }
  }, [route, pickup, destination, driverLocation, map]);

  return null;
}

export default function MapView({
  pickup,
  destination,
  driverLocation,
  driverPopupText = 'едет к нас',
  roadPathOverride = null,
  isSearching = false,
  onRouteCalculated,
  onRoutePathReady,
}: Props) {
  const bishkek: [number, number] = [42.8746, 74.5698];

  const [route, setRoute] = useState<RouteData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trafficEnabled, setTrafficEnabled] = useState(true);
  const [smoothDriverPos, setSmoothDriverPos] = useState<[number, number] | null>(
    null
  );

  const prevDriverPosRef = useRef<[number, number] | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const callbackRef = useRef(onRouteCalculated);
  const pathReadyRef = useRef(onRoutePathReady);

  useEffect(() => {
    callbackRef.current = onRouteCalculated;
  }, [onRouteCalculated]);

  useEffect(() => {
    pathReadyRef.current = onRoutePathReady;
  }, [onRoutePathReady]);

  useEffect(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (!driverLocation) {
      prevDriverPosRef.current = null;
      setSmoothDriverPos(null);
      return;
    }

    const target: [number, number] = [driverLocation.lat, driverLocation.lon];
    const start: [number, number] = prevDriverPosRef.current ?? target;

    if (start[0] === target[0] && start[1] === target[1]) {
      prevDriverPosRef.current = target;
      setSmoothDriverPos(target);
      return;
    }

    const durationMs = 1100;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      const lat = start[0] + (target[0] - start[0]) * eased;
      const lon = start[1] + (target[1] - start[1]) * eased;

      setSmoothDriverPos([lat, lon]);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        prevDriverPosRef.current = target;
        animFrameRef.current = null;
      }
    };

    animFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [driverLocation?.lat, driverLocation?.lon]);

  const nearbyTaxis = useMemo(() => {
    if (!isSearching || !pickup || driverLocation) {
      return [];
    }
    return generateNearbyTaxis(pickup);
  }, [isSearching, pickup, driverLocation]);

  const nearestTaxi = useMemo(() => {
    if (!nearbyTaxis.length) return null;
    return [...nearbyTaxis].sort((a, b) => a.etaMinutes - b.etaMinutes)[0];
  }, [nearbyTaxis]);

  useEffect(() => {
    if (!pickup || !destination) {
      setRoute(null);
      setError('');
      setLoading(false);
      callbackRef.current?.(null);
      pathReadyRef.current?.([]);
      return;
    }

    const start = pickup;
    const end = destination;

    if (!API_KEY) {
      setError('Не найден API-ключ TomTom. Проверьте файл .env');
      return;
    }

    if (
      !Number.isFinite(start.lat) ||
      !Number.isFinite(start.lon) ||
      !Number.isFinite(end.lat) ||
      !Number.isFinite(end.lon) ||
      Math.abs(start.lat) > 90 ||
      Math.abs(end.lat) > 90 ||
      Math.abs(start.lon) > 180 ||
      Math.abs(end.lon) > 180
    ) {
      setError('Некорректные координаты адреса');
      return;
    }

    const controller = new AbortController();

    async function calculateRoute() {
      setLoading(true);
      setError('');
      setRoute(null);
      callbackRef.current?.(null);

      try {
        const directDistance = haversineDistance(
          start.lat,
          start.lon,
          end.lat,
          end.lon
        );

        if (directDistance < 0.01) {
          throw new Error(
            'Точки отправления и назначения практически совпадают'
          );
        }

        const locations =
          `${start.lat},${start.lon}:` +
          `${end.lat},${end.lon}`;

        const params = new URLSearchParams({
          traffic: 'true',
          routeType: 'fastest',
          travelMode: 'car',
          departAt: 'now',
          computeTravelTimeFor: 'all',
          routeRepresentation: 'polyline',
          key: API_KEY,
        });

        const url = `${ROUTE_URL}${locations}/json?${params.toString()}`;
        const response = await fetch(url, { signal: controller.signal });

        if (!response.ok) {
          throw new Error(`Ошибка TomTom: HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data.routes?.length) {
          throw new Error('TomTom не нашёл автомобильный маршрут');
        }

        const result = data.routes[0];
        const summary = result.summary;

        if (!Number.isFinite(summary.lengthInMeters) || summary.lengthInMeters <= 0) {
          throw new Error('Некорректная длина маршрута');
        }

        const distanceKm = summary.lengthInMeters / 1000;

        if (distanceKm < directDistance * 0.95) {
          throw new Error(
            'TomTom вернул подозрительно короткий маршрут. Проверьте координаты выбранных адресов.'
          );
        }

        const coordinates: [number, number][] = result.legs.flatMap(
          (leg: { points: { latitude: number; longitude: number }[] }) =>
            leg.points.map(
              (point: { latitude: number; longitude: number }) =>
                [point.latitude, point.longitude] as [number, number]
            )
        );

        if (coordinates.length < 2) {
          throw new Error('Не удалось получить геометрию маршрута');
        }

        const durationMinutes = Math.ceil(summary.travelTimeInSeconds / 60);
        const noTrafficDurationMinutes = Math.ceil(
          (summary.noTrafficTravelTimeInSeconds ?? summary.travelTimeInSeconds) / 60
        );
        const trafficDelayMinutes = Math.max(
          0,
          Math.ceil((summary.trafficDelayInSeconds ?? 0) / 60)
        );

        if (controller.signal.aborted) return;

        const newRoute: RouteData = {
          coordinates,
          distanceKm,
          durationMinutes,
          noTrafficDurationMinutes,
          trafficDelayMinutes,
        };

        setRoute(newRoute);
        pathReadyRef.current?.(coordinates);
        callbackRef.current?.({
          distanceKm,
          durationMinutes,
          noTrafficDurationMinutes,
          trafficDelayMinutes,
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('Ошибка расчёта маршрута:', err);
        setError(err instanceof Error ? err.message : 'Не удалось построить маршрут');
        callbackRef.current?.(null);
        pathReadyRef.current?.([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    calculateRoute();
    return () => controller.abort();
  }, [pickup?.lat, pickup?.lon, destination?.lat, destination?.lon]);

  const trafficUrl = API_KEY
    ? `${TRAFFIC_TILE_URL}?apiVersion=1&key=${encodeURIComponent(
        API_KEY
      )}&style=light&tileSize=256`
    : '';

  const markerPos =
    smoothDriverPos ??
    (driverLocation ? [driverLocation.lat, driverLocation.lon] : null);

  const activePolylineCoords =
    roadPathOverride && roadPathOverride.length >= 2
      ? roadPathOverride
      : route?.coordinates ?? null;

  return (
    <div className="map-container">
      <MapContainer
        center={bishkek}
        zoom={13}
        scrollWheelZoom={true}
        zoomControl={false}
        className="leaflet-map"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {trafficEnabled && API_KEY && (
          <TileLayer
            key="traffic-layer"
            url={trafficUrl}
            opacity={1}
            zIndex={450}
            tileSize={256}
            maxZoom={22}
            keepBuffer={4}
          />
        )}

        <ZoomControl position="bottomright" />

        <MapUpdater
          route={route}
          pickup={pickup}
          destination={destination}
          driverLocation={driverLocation}
        />

        {nearbyTaxis.map((taxi) => (
          <Marker
            key={taxi.id}
            position={[taxi.lat, taxi.lon]}
            icon={nearbyTaxiIcon}
          >
            <Popup>
              🚕 {taxi.label}
              <br />
              Подача ~{taxi.etaMinutes} мин ({taxi.distanceKm} км)
            </Popup>
          </Marker>
        ))}

        {activePolylineCoords && (
          <>
            <Polyline
              positions={activePolylineCoords}
              pathOptions={{
                color: '#ffffff',
                weight: 11,
                opacity: 0.95,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />

            <Polyline
              positions={activePolylineCoords}
              pathOptions={{
                color: '#8B3450',
                weight: 6,
                opacity: 1,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </>
        )}

        {pickup && (
          <CircleMarker
            center={[pickup.lat, pickup.lon]}
            radius={9}
            pathOptions={{
              color: '#ffffff',
              fillColor: '#791F3B',
              fillOpacity: 1,
              weight: 4,
            }}
          >
            <Popup>Откуда: {pickup.label}</Popup>
          </CircleMarker>
        )}

        {destination && (
          <CircleMarker
            center={[destination.lat, destination.lon]}
            radius={9}
            pathOptions={{
              color: '#ffffff',
              fillColor: '#D7A5B3',
              fillOpacity: 1,
              weight: 4,
            }}
          >
            <Popup>Куда: {destination.label}</Popup>
          </CircleMarker>
        )}

        {markerPos && (
          <Marker
            position={markerPos as [number, number]}
            icon={taxiMarkerIcon}
          >
            <Popup>🚕 {driverPopupText}</Popup>
          </Marker>
        )}
      </MapContainer>

      <button
        type="button"
        onClick={() => setTrafficEnabled((previous) => !previous)}
        style={{
          position: 'absolute',
          top: 20,
          right: 20,
          zIndex: 1000,
          padding: '15px 22px',
          border: 'none',
          borderRadius: 16,
          background: '#ffffff',
          color: '#4A1428',
          fontSize: 15,
          fontWeight: 700,
          cursor: 'pointer',
          boxShadow: '0 5px 25px rgba(74,20,40,0.16)',
        }}
      >
        🚦 Пробки: {trafficEnabled ? 'Вкл' : 'Выкл'}
      </button>

      {isSearching && nearestTaxi && (
        <div
          style={{
            position: 'absolute',
            bottom: 105,
            left: 22,
            zIndex: 1000,
            background: '#ffffff',
            padding: '12px 16px',
            borderRadius: 12,
            boxShadow: '0 5px 25px rgba(74,20,40,0.16)',
            color: '#4A1428',
            maxWidth: 280,
          }}
        >
          <div style={{ fontSize: 10, color: '#9B5067', fontWeight: 700, letterSpacing: 1 }}>
            МАШИНЫ ПОБЛИЗОСТИ
          </div>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 13 }}>
            Рядом машин: {nearbyTaxis.length} · ожидание ~{nearestTaxi.etaMinutes} мин
          </strong>
          <small style={{ color: '#806D73', fontSize: 11 }}>
            Ближайшее авто в {nearestTaxi.distanceKm} км
          </small>
        </div>
      )}

      {pickup && destination && (
        <div
          style={{
            position: 'absolute',
            top: 20,
            left: 20,
            zIndex: 1000,
            background: '#ffffff',
            padding: '20px 24px',
            borderRadius: 16,
            boxShadow: '0 5px 25px rgba(74,20,40,0.15)',
            minWidth: 230,
            color: '#4A1428',
          }}
        >
          {loading ? (
            <strong>Рассчитываем маршрут...</strong>
          ) : error ? (
            <div style={{ color: '#B42318' }}>
              <strong>Ошибка маршрута</strong>
              <p style={{ fontSize: 12 }}>{error}</p>
            </div>
          ) : route ? (
            <>
              <div
                style={{
                  fontSize: 11,
                  color: '#987F87',
                  letterSpacing: 1,
                  marginBottom: 10,
                }}
              >
                ВАШ МАРШРУТ
              </div>

              <div style={{ display: 'flex', gap: 24 }}>
                <div>
                  <strong style={{ fontSize: 23 }}>
                    {route.distanceKm.toFixed(1)} км
                  </strong>
                  <div style={{ fontSize: 12, color: '#987F87' }}>Расстояние</div>
                </div>

                <div>
                  <strong style={{ fontSize: 23 }}>
                    {route.durationMinutes} мин
                  </strong>
                  <div style={{ fontSize: 12, color: '#987F87' }}>В пути</div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: '1px solid #F0E3E7',
                  fontSize: 12,
                  lineHeight: 1.8,
                  color: '#987F87',
                }}
              >
                Без пробок: {route.noTrafficDurationMinutes} мин
                <br />
                Задержка: {route.trafficDelayMinutes} мин
              </div>
            </>
          ) : null}
        </div>
      )}

      <div className="map-label">
        <span className="map-dot" />
        Бишкек, Кыргызстан
      </div>
    </div>
  );
}