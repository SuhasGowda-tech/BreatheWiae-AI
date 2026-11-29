import { useEffect, useState } from 'react';

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';

import {
  Search,
  MapPin,
  Loader2,
  Compass,
  X,
} from 'lucide-react';

import {
  DEMO_LOCATIONS,
  createCustomDemoLocationFromMap,
  formatCoordinatesLabel,
  getAqiCategory,
} from '../data/demoAirQualityData';

import type { UrbanLocationDemo } from '../types/airQuality';

interface IndiaMapPickerProps {
  apiKey: string | null;
  configLoading: boolean;
  selectedCity: UrbanLocationDemo;
  cityAqi: number;
  onSelectCity: (city: UrbanLocationDemo) => void;
}

interface GeoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
  admin2?: string;
  display_name?: string;
  source?: 'openstreetmap' | 'open-meteo';
}

interface MapControllerProps {
  selectedCity: UrbanLocationDemo;
}

function MapController({ selectedCity }: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    map.flyTo(
      [selectedCity.lat, selectedCity.lng],
      9,
      { duration: 1 }
    );
  }, [map, selectedCity.lat, selectedCity.lng]);

  return null;
}

interface MapClickHandlerProps {
  onMapClick: (lat: number, lng: number) => void;
}

function MapClickHandler({ onMapClick }: MapClickHandlerProps) {
  useMapEvents({
    click(event) {
      onMapClick(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export default function IndiaMapPicker({
  apiKey,
  configLoading,
  selectedCity,
  cityAqi,
  onSelectCity,
}: IndiaMapPickerProps) {
  // Keep compatibility with the existing App.tsx props.
  void apiKey;
  void configLoading;

  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [showResults, setShowResults] = useState(false);

  const selectedCategory = getAqiCategory(cityAqi);

  // Search Indian locations using the backend API.
  const searchLocations = async (
    event: { preventDefault: () => void }
  ) => {
    event.preventDefault();

    const query = searchText.trim();

    if (query.length < 2) {
      setError('Enter at least 2 characters.');
      return;
    }

    setSearching(true);
    setError('');
    setResults([]);
    setShowResults(true);

    try {
      const response = await fetch(
        `/api/location-search?q=${encodeURIComponent(query)}`
      );

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));

        throw new Error(
          body.error || 'Location search failed.'
        );
      }

      const data = await response.json();

      const indiaResults: GeoResult[] = Array.isArray(data.results)
        ? data.results.filter(
            (place: GeoResult) =>
              Number.isFinite(place.latitude) &&
              Number.isFinite(place.longitude) &&
              place.country?.toLowerCase() === 'india'
          )
        : [];

      setResults(indiaResults);

      if (indiaResults.length === 0) {
        setError(
          'No matching Indian locations found. Try another spelling.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to search right now. Please try again.'
      );
    } finally {
      setSearching(false);
    }
  };

  // Select a location from search results.
  const selectSearchResult = (place: GeoResult) => {
    const fullAddress =
      place.display_name ||
      [
        place.name,
        place.admin2,
        place.admin1,
        place.country,
      ]
        .filter(Boolean)
        .join(', ');

    const location = createCustomDemoLocationFromMap({
      name: place.name,
      district: [place.admin2, place.admin1]
        .filter(Boolean)
        .join(', '),
      formattedAddress: fullAddress,
      lat: place.latitude,
      lng: place.longitude,
      sourceMethod: 'places_search',
    });

    onSelectCity(location);

    setSearchText(place.name);
    setShowResults(false);
    setResults([]);
    setError('');
  };

  // Select a location by clicking the map.
  const handleMapClick = (lat: number, lng: number) => {
    if (
      lat < 6 ||
      lat > 38 ||
      lng < 68 ||
      lng > 98
    ) {
      setError('Please select a location within India.');
      return;
    }

    const location = createCustomDemoLocationFromMap({
      name: 'Selected Location',
      district: 'Custom Map Selection',
      lat,
      lng,
      sourceMethod: 'map_click',
    });

    onSelectCity(location);

    setSearchText('');
    setResults([]);
    setError('');
    setShowResults(false);
  };

  // Clear the search.
  const clearSearch = () => {
    setSearchText('');
    setResults([]);
    setError('');
    setShowResults(false);
  };

  // Reset to the first demo city.
  const resetMap = () => {
    onSelectCity(DEMO_LOCATIONS[0]);
    setSearchText('');
    setResults([]);
    setError('');
    setShowResults(false);
  };

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">
            Explore Air Quality Across India
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Search Indian villages, towns, districts or cities,
            or select a point on the map.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: selectedCategory.accentHex,
            }}
          />

          <span className="text-sm text-slate-300">
            AQI:{' '}
            <strong className="text-white">
              {cityAqi}
            </strong>
            {' · '}
            {selectedCategory.label}
          </span>
        </div>
      </div>

      {/* Location Search */}
      <form
        onSubmit={searchLocations}
        className="relative flex gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />

          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search any Indian village, town or city..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3 pl-10 pr-10 text-sm text-white outline-none focus:border-emerald-500"
          />

          {searchText && (
            <button
              type="button"
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={searching}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
        >
          {searching ? (
            <Loader2
              size={16}
              className="animate-spin"
            />
          ) : (
            <Search size={16} />
          )}

          Search
        </button>
      </form>

      {/* Search Results */}
      {showResults && (
        <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900 p-3">

          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-white">
              Search Results ({results.length})
            </p>

            <button
              type="button"
              onClick={() => setShowResults(false)}
              className="text-slate-400 hover:text-white"
              aria-label="Close search results"
            >
              <X size={16} />
            </button>
          </div>

          {results.map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => selectSearchResult(place)}
              className="flex w-full items-start gap-3 rounded-lg p-3 text-left hover:bg-slate-800"
            >
              <MapPin
                size={17}
                className="mt-1 shrink-0 text-emerald-400"
              />

              <span className="min-w-0">
                <span className="block text-sm font-medium text-white">
                  {place.name}
                </span>

                <span className="block text-xs text-slate-400">
                  {place.display_name ||
                    [
                      place.admin2,
                      place.admin1,
                      place.country,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
          {error}
        </p>
      )}

      {/* Interactive Map */}
      <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">

        <div className="flex items-center justify-between border-b border-slate-700 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-white">
              India Interactive Map
            </p>

            <p className="text-xs text-slate-400">
              Select a location on the map.
            </p>
          </div>

          <button
            type="button"
            onClick={resetMap}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
          >
            <Compass size={14} />
            Reset
          </button>
        </div>

        <MapContainer
          center={[22.3511, 78.6677]}
          zoom={5}
          minZoom={4}
          maxZoom={17}
          scrollWheelZoom
          style={{
            height: '440px',
            width: '100%',
            background: '#0f172a',
          }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapController selectedCity={selectedCity} />

          <MapClickHandler onMapClick={handleMapClick} />

          {/* Major City Markers */}
          {DEMO_LOCATIONS.map((city) => (
            <CircleMarker
              key={city.id}
              center={[city.lat, city.lng]}
              radius={
                selectedCity.id === city.id ? 10 : 7
              }
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: getAqiCategory(city.baseAqi).accentHex,
                fillOpacity: 0.95,
              }}
              eventHandlers={{
                click: () => onSelectCity(city),
              }}
            >
              <Popup>
                <strong>{city.city}</strong>
                <br />
                AQI: {city.baseAqi}
                <br />
                {getAqiCategory(city.baseAqi).label}
              </Popup>
            </CircleMarker>
          ))}

          {/* Selected Location Marker */}
          <CircleMarker
            center={[
              selectedCity.lat,
              selectedCity.lng,
            ]}
            radius={12}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: selectedCategory.accentHex,
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <strong>{selectedCity.city}</strong>
              <br />
              {selectedCity.regionLabel}
              <br />
              AQI: {cityAqi}
            </Popup>
          </CircleMarker>
        </MapContainer>

        {/* Selected Location Details */}
        <div className="border-t border-slate-700 px-4 py-3">
          <p className="text-sm font-semibold text-white">
            <MapPin
              size={14}
              className="mr-1 inline text-emerald-400"
            />

            {selectedCity.regionLabel}
          </p>

          <p className="mt-1 text-xs text-slate-400">
            {formatCoordinatesLabel(
              selectedCity.lat,
              selectedCity.lng
            )}
          </p>
        </div>
      </div>

      {/* Major Indian Cities */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-white">
          Explore 12 Major Indian Cities
        </h3>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">

          {DEMO_LOCATIONS.map((city) => {
            const category = getAqiCategory(city.baseAqi);
            const active = selectedCity.id === city.id;

            return (
              <button
                type="button"
                key={city.id}
                onClick={() => onSelectCity(city)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-emerald-400 bg-emerald-500/10'
                    : 'border-slate-700 bg-slate-900 hover:border-slate-500'
                }`}
              >
                <p className="text-sm font-semibold text-white">
                  {city.city}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {city.state}
                </p>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs text-slate-400">
                    AQI
                  </span>

                  <span
                    className="text-sm font-bold"
                    style={{
                      color: category.accentHex,
                    }}
                  >
                    {city.baseAqi}
                  </span>
                </div>

                <p className="mt-1 text-xs text-slate-400">
                  {category.shortLabel}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Data Transparency */}
      <p className="text-xs leading-relaxed text-slate-500">
        Map data © OpenStreetMap contributors. Location search
        powered by OpenStreetMap Nominatim. Custom location AQI
        profiles are simulated CPCB-formula demonstrations, not
        live monitoring station readings.
      </p>

    </div>
  );
}