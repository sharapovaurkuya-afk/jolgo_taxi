import { useEffect, useState } from 'react';

export type Place = {
  label: string;
  lat: number;
  lon: number;
};

type Props = {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (place: Place) => void;
};

type TomTomResult = {
  poi?: {
    name?: string;
  };
  address?: {
    freeformAddress?: string;
    municipality?: string;
    streetName?: string;
  };
  position?: {
    lat: number;
    lon: number;
  };
};

// Популярные места Бишкека с известными координатами
const BISHKEK_PLACES: {
  name: string;
  address: string;
  lat: number;
  lon: number;
  aliases: string[];
}[] = [
  {
    name: 'Vefa Center',
    address: 'ул. Горького, 27/1, Бишкек',
    lat: 42.85747,
    lon: 74.60955,
    aliases: ['ве', 'веф', 'вефа', 'vefa', 'vefa center'],
  },
  {
    name: 'ЦУМ «Айчүрөк»',
    address: 'проспект Чуй, 155, Бишкек',
    lat: 42.8762,
    lon: 74.6145,
    aliases: ['ц', 'цу', 'цум', 'айчурек', 'айчүрөк', 'tsum', 'aichurek'],
  },
];

const API_KEY = import.meta.env.VITE_TOMTOM_API_KEY;

const SEARCH_URL = 'https://api.tomtom.com/search/2/search/';

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'.,]/g, '')
    .trim();
}

function findLocalPlaces(query: string): Place[] {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery) return [];

  return BISHKEK_PLACES
    .filter((place) => {
      const names = [place.name, ...place.aliases];

      return names.some((name) =>
        normalize(name).includes(normalizedQuery) ||
        normalizedQuery.includes(normalize(name))
      );
    })
    .map((place) => ({
      label: `${place.name}, ${place.address}`,
      lat: place.lat,
      lon: place.lon,
    }));
}

async function searchTomTom(
  query: string,
  signal: AbortSignal
): Promise<Place[]> {
  if (!API_KEY) return [];

  const params = new URLSearchParams({
    key: API_KEY,
    countrySet: 'KG',
    lat: '42.8746',
    lon: '74.5698',
    limit: '20',
    language: 'ru-RU',
    typeahead: 'false',
    idxSet: 'POI,PAD,Str,Xstr,Geo,Addr',
    maxFuzzyLevel: '4',
  });

  const url =
    `${SEARCH_URL}${encodeURIComponent(query)}.json?${params.toString()}`;

  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Ошибка TomTom: ${response.status}`);
  }

  const data = await response.json();
  const items: TomTomResult[] = data.results ?? [];

  return items
    .filter((item) => {
      if (!item.position) return false;

      if (
        !Number.isFinite(item.position.lat) ||
        !Number.isFinite(item.position.lon)
      ) {
        return false;
      }

      // Не показываем результат, если найден только город
      const poiName = item.poi?.name?.trim();
      const streetName = item.address?.streetName?.trim();

      return Boolean(poiName || streetName);
    })
    .map((item) => {
      const poiName = item.poi?.name?.trim();
      const streetName = item.address?.streetName?.trim();
      const address = item.address?.freeformAddress?.trim();

      const name = poiName || streetName || 'Место в Бишкеке';

      return {
        label: address
          ? `${name}, ${address}`
          : `${name}, Бишкек`,
        lat: item.position!.lat,
        lon: item.position!.lon,
      };
    });
}

export default function AddressAutocomplete({
  label,
  placeholder,
  value,
  onChange,
  onSelect,
}: Props) {
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const query = value.trim();

    if (query.length < 2 || !isOpen) {
      setResults([]);
      setError('');
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');

      // Сначала ищем в списке известных мест
      const localPlaces = findLocalPlaces(query);

      try {
        // Затем ищем остальные места через TomTom
        const remotePlaces = await searchTomTom(
          `${query} Бишкек`,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const allPlaces = [...localPlaces, ...remotePlaces];

        // Удаляем дубли по координатам
        const uniquePlaces = allPlaces.filter(
          (place, index, array) =>
            array.findIndex(
              (item) =>
                Math.abs(item.lat - place.lat) < 0.0001 &&
                Math.abs(item.lon - place.lon) < 0.0001
            ) === index
        );

        setResults(uniquePlaces);
      } catch (err) {
        if (controller.signal.aborted) return;

        // Если TomTom недоступен, всё равно показываем
        // найденные локальные места
        setResults(localPlaces);

        if (localPlaces.length === 0) {
          setError('Не удалось выполнить поиск. Попробуйте ещё раз.');
        }

        console.error('Ошибка поиска:', err);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, isOpen]);

  function choosePlace(place: Place) {
    onChange(place.label);
    onSelect(place);
    setResults([]);
    setIsOpen(false);
  }

  return (
    <div className="address-input address-search">
      <label>{label}</label>

      <input
        type="text"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          window.setTimeout(() => {
            setIsOpen(false);
          }, 200);
        }}
      />

      {isOpen && (
        <div className="address-suggestions">
          {loading && (
            <div className="no-suggestions">
              Ищем места в Бишкеке...
            </div>
          )}

          {!loading && error && (
            <div className="no-suggestions">
              {error}
            </div>
          )}

          {!loading &&
            !error &&
            value.trim().length < 2 && (
              <div className="no-suggestions">
                Введите минимум 2 буквы
              </div>
            )}

          {!loading &&
            !error &&
            value.trim().length >= 2 &&
            results.length === 0 && (
              <div className="no-suggestions">
                Места не найдены. Попробуйте другое название.
              </div>
            )}

          {!loading && results.length > 0 && (
            <>
              <div className="suggestions-count">
                Найдено мест: {results.length}
              </div>

              {results.map((place, index) => (
                <button
                  type="button"
                  key={`${place.lat}-${place.lon}-${index}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choosePlace(place)}
                >
                  <span className="suggestion-icon">
                    ⌖
                  </span>

                  <span className="suggestion-text">
                    <b>{place.label}</b>
                    <small>
                      Бишкек, Кыргызстан
                    </small>
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}