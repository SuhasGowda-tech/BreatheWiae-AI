import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMapView,
  MapMouseEvent,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Globe,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  DEMO_LOCATIONS,
  createCustomDemoLocationFromMap,
  formatCoordinatesLabel,
  getAqiCategory,
} from '../data/demoAirQualityData';
import {
  isMapsQuotaError,
  useAutocompleteSuggestions,
} from '../hooks/useAutocompleteSuggestions';
import { UrbanLocationDemo } from '../types/airQuality';
import { getCpcbCategoryColorHex } from '../utils/cpcbAqi';

const INDIA_OVERVIEW_CENTER = { lat: 22.3511, lng: 78.6677 };
const INDIA_OVERVIEW_ZOOM = 4.8;

interface IndiaMapPickerProps {
  apiKey: string | null;
  configLoading: boolean;
  selectedCity: UrbanLocationDemo;
  cityAqi: number;
  onSelectCity: (city: UrbanLocationDemo) => void;
}

function extractDistrictAndState(
  addressComponents?: google.maps.places.AddressComponent[]
): { district?: string; state?: string } {
  if (!addressComponents || addressComponents.length === 0) return {};
  let locality: string | undefined;
  let sublocality: string | undefined;
  let state: string | undefined;

  for (const comp of addressComponents) {
    if (comp.types.includes('sublocality_level_1') || comp.types.includes('sublocality')) {
      sublocality = sublocality ?? comp.longText ?? undefined;
    } else if (comp.types.includes('locality')) {
      locality = locality ?? comp.longText ?? undefined;
    } else if (comp.types.includes('administrative_area_level_1')) {
      state = state ?? comp.longText ?? undefined;
    }
  }

  const district = [sublocality, locality].filter(Boolean).join(', ') || state;
  return { district, state };
}

function CityExplorerGrid({
  selectedCity,
  onSelectCity,
}: {
  selectedCity: UrbanLocationDemo;
  onSelectCity: (city: UrbanLocationDemo) => void;
}) {
  const [filterText, setFilterText] = useState('');

  const filteredCities = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return DEMO_LOCATIONS;
    return DEMO_LOCATIONS.filter(
      (c) =>
        c.city.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q)
    );
  }, [filterText]);

  return (
    <div className="bw-glass-card rounded-2xl border border-slate-700/60 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-base font-bold text-white">
            12 Major Indian Cities Explorer (Simulated Demo Profiles)
          </h3>
          <p className="text-xs text-slate-400">
            Click any city to focus the map and synchronize Dashboard, AI Daily Planner, and Simulator.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter 12 cities or states..."
            aria-label="Filter 12 Indian cities"
            className="min-h-[36px] w-full rounded-xl border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
          />
        </div>
      </div>

      {filteredCities.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-700 py-5 text-center text-xs text-slate-400">
          No preset city matches &ldquo;{filterText}&rdquo;. Use Google Places search above for any town or locality across India.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCities.map((loc) => {
            const cat = getAqiCategory(loc.baseAqi);
            const isSelected = loc.id === selectedCity.id;
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => onSelectCity(loc)}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/12'
                    : 'border-slate-800 bg-slate-950/75 hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-white">
                      {loc.city}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {loc.district}, {loc.state}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-bold tabular-nums ${cat.textClass}`}
                  >
                    {loc.baseAqi}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px]">
                  <span className={`font-semibold ${cat.textClass}`}>{cat.shortLabel}</span>
                  <span className="font-mono text-slate-400">
                    {loc.dominantPollutant}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MissingMapsConfigPanel({
  reason,
  selectedCity,
  onSelectCity,
}: {
  reason: 'missing' | 'auth_error';
  selectedCity: UrbanLocationDemo;
  onSelectCity: (city: UrbanLocationDemo) => void;
}) {
  return (
    <section id="india-map" className="space-y-5">
      <div
        role="region"
        aria-label="Google Maps setup instructions"
        className="bw-surface-gradient rounded-2xl border border-amber-400/30 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
            {reason === 'auth_error' ? (
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            ) : (
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="font-mono text-xs font-semibold text-amber-300">
              {reason === 'auth_error'
                ? 'Google Maps Authentication or Quota Issue'
                : 'Google Maps Configuration Required'}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-white">
              {reason === 'auth_error'
                ? 'Unable to load the interactive Google Map right now'
                : 'Configure VITE_GOOGLE_MAPS_API_KEY to enable the interactive India map'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {reason === 'auth_error'
                ? 'The Google Maps JavaScript API failed to authorize or reached its quota limit. Verify your API key, billing status, HTTP referrer restrictions, and enabled APIs below.'
                : 'No Google Maps API key was detected in your environment. Add a browser API key to explore all of India, search any street or locality with Google Places, and pin locations directly.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-700/70 bg-slate-950/80 p-4 text-xs text-slate-300 sm:grid-cols-3">
          <div>
            <span className="font-mono font-semibold text-emerald-300">1. Enable APIs</span>
            <p className="mt-1 leading-relaxed text-slate-400">
              In Google Cloud Console, enable <strong className="text-white">Maps JavaScript API</strong> and{' '}
              <strong className="text-white">Places API (New)</strong>.
            </p>
          </div>
          <div>
            <span className="font-mono font-semibold text-emerald-300">2. Set Env Variable</span>
            <p className="mt-1 leading-relaxed text-slate-400">
              Add <code className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-cyan-200">VITE_GOOGLE_MAPS_API_KEY</code>{' '}
              in AI Studio Secrets or your local <code className="font-mono text-white">.env</code> file.
            </p>
          </div>
          <div>
            <span className="font-mono font-semibold text-emerald-300">3. Restrict Key</span>
            <p className="mt-1 leading-relaxed text-slate-400">
              Restrict the browser key to your app&apos;s HTTP referrers and required APIs via{' '}
              <a
                href="https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-300 hover:text-cyan-200"
              >
                API key restriction docs
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      <CityExplorerGrid selectedCity={selectedCity} onSelectCity={onSelectCity} />
    </section>
  );
}

interface InnerIndiaMapProps {
  selectedCity: UrbanLocationDemo;
  cityAqi: number;
  onSelectCity: (city: UrbanLocationDemo) => void;
}

function InnerIndiaMap({
  selectedCity,
  cityAqi,
  onSelectCity,
}: InnerIndiaMapProps) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const apiStatus = useApiLoadingStatus();
  const listboxId = useId();
  const searchInputId = useId();

  const [activeMarkerRef, activeMarker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);
  const [searchValue, setSearchValue] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const [placeFetchLoading, setPlaceFetchLoading] = useState(false);
  const [resolvingClick, setResolvingClick] = useState(false);
  const [mapActionError, setMapActionError] = useState<string | null>(null);
  const [isOverviewZoom, setIsOverviewZoom] = useState(true);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const lastCenteredIdRef = useRef<string>(selectedCity.id);

  const {
    suggestions,
    isLoading: suggestionsLoading,
    error: suggestionsError,
    resetSession,
  } = useAutocompleteSuggestions(searchValue);

  useEffect(() => {
    const handleDocClick = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  useEffect(() => {
    if (!map) return;
    if (lastCenteredIdRef.current !== selectedCity.id) {
      lastCenteredIdRef.current = selectedCity.id;
      map.panTo({ lat: selectedCity.lat, lng: selectedCity.lng });
      const currentZoom = map.getZoom() ?? INDIA_OVERVIEW_ZOOM;
      if (currentZoom < 10) {
        map.setZoom(11);
      }
      setIsOverviewZoom(false);
      setInfoOpen(true);
    }
  }, [map, selectedCity.id, selectedCity.lat, selectedCity.lng]);

  const handleSelectPrediction = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;

      setPlaceFetchLoading(true);
      setMapActionError(null);
      setDropdownOpen(false);

      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'displayName',
            'formattedAddress',
            'location',
            'viewport',
            'addressComponents',
          ],
        });

        resetSession();

        if (!place.location) {
          setMapActionError('Selected place has no map coordinates. Try another query or click directly on the map.');
          setPlaceFetchLoading(false);
          return;
        }

        const lat = place.location.lat();
        const lng = place.location.lng();
        const displayName =
          place.displayName ||
          suggestion.placePrediction.mainText?.text ||
          suggestion.placePrediction.text.text;
        const formattedAddress =
          place.formattedAddress || suggestion.placePrediction.text.text;
        const { district } = extractDistrictAndState(place.addressComponents);

        const nextLocation = createCustomDemoLocationFromMap({
          name: displayName,
          district,
          formattedAddress,
          lat,
          lng,
          sourceMethod: 'places_search',
        });

        lastCenteredIdRef.current = nextLocation.id;
        onSelectCity(nextLocation);
        setSearchValue(displayName);
        setInfoOpen(true);
        setIsOverviewZoom(false);

        if (map) {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else {
            map.panTo({ lat, lng });
            map.setZoom(13);
          }
        }
      } catch (err: unknown) {
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setMapActionError(
            'Google Places quota reached. You can still click anywhere on the map or choose from the 12-city explorer.'
          );
        } else {
          setMapActionError(
            'Unable to fetch full details for that place. Try another suggestion or click directly on the map.'
          );
        }
      } finally {
        setPlaceFetchLoading(false);
      }
    },
    [placesLib, resetSession, onSelectCity, map]
  );

  const handleMapClick = useCallback(
    async (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (!latLng) return;

      const lat = latLng.lat;
      const lng = latLng.lng;
      setMapActionError(null);
      setDropdownOpen(false);
      setResolvingClick(true);

      if (map) {
        map.panTo({ lat, lng });
        const currentZoom = map.getZoom() ?? INDIA_OVERVIEW_ZOOM;
        if (currentZoom < 8) {
          map.setZoom(10);
        }
        setIsOverviewZoom(false);
      }

      const initialCoordsLabel = formatCoordinatesLabel(lat, lng);
      const initialPinLocation = createCustomDemoLocationFromMap({
        name: 'Pinned India Location',
        district: 'Map Pin Selection',
        formattedAddress: initialCoordsLabel,
        lat,
        lng,
        sourceMethod: 'map_click',
      });
      lastCenteredIdRef.current = initialPinLocation.id;
      onSelectCity(initialPinLocation);
      setInfoOpen(true);

      if (!placesLib) {
        setResolvingClick(false);
        return;
      }

      try {
        const { Place } = placesLib;
        const { places } = await Place.searchNearby({
          fields: ['displayName', 'formattedAddress', 'addressComponents'],
          locationRestriction: {
            center: { lat, lng },
            radius: 4000,
          },
          maxResultCount: 1,
          rankPreference: 'DISTANCE' as google.maps.places.SearchNearbyRankPreferenceString,
          language: 'en',
          region: 'IN',
        });

        const nearest = places?.[0];
        if (nearest) {
          const { district } = extractDistrictAndState(nearest.addressComponents);
          const resolvedName = nearest.displayName || district || 'Selected India Location';
          const enriched = createCustomDemoLocationFromMap({
            name: resolvedName,
            district: district || 'Near map pin',
            formattedAddress: nearest.formattedAddress ?? initialCoordsLabel,
            lat,
            lng,
            sourceMethod: 'map_click',
          });
          lastCenteredIdRef.current = enriched.id;
          onSelectCity(enriched);
        }
      } catch (err: unknown) {
        if (isMapsQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        setResolvingClick(false);
      }
    },
    [map, placesLib, onSelectCity]
  );

  const handleResetIndiaView = () => {
    if (!map) return;
    map.panTo(INDIA_OVERVIEW_CENTER);
    map.setZoom(INDIA_OVERVIEW_ZOOM);
    setIsOverviewZoom(true);
  };

  const handleFocusSelected = () => {
    if (!map) return;
    map.panTo({ lat: selectedCity.lat, lng: selectedCity.lng });
    map.setZoom(12);
    setIsOverviewZoom(false);
    setInfoOpen(true);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || suggestions.length === 0) {
      if (e.key === 'Escape') setDropdownOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0) {
      e.preventDefault();
      const chosen = suggestions[highlightedIdx];
      if (chosen) void handleSelectPrediction(chosen);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  if (
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <MissingMapsConfigPanel
        reason="auth_error"
        selectedCity={selectedCity}
        onSelectCity={onSelectCity}
      />
    );
  }

  const cityCategory = getAqiCategory(cityAqi);
  const activeHex = getCpcbCategoryColorHex(cityAqi);
  const showNoResults =
    dropdownOpen &&
    searchValue.trim().length >= 2 &&
    !suggestionsLoading &&
    !suggestionsError &&
    suggestions.length === 0;

  return (
    <section
      id="india-map"
      aria-labelledby="india-map-heading"
      className="space-y-5"
    >
      <div className="bw-surface-gradient rounded-2xl border border-cyan-400/20 p-4 sm:p-6 space-y-4">
        {/* Header & Camera Controls */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300">
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold">
                Interactive India Air Quality Map · Google Maps Platform
              </span>
            </div>
            <h1
              id="india-map-heading"
              className="mt-1 font-display text-xl font-bold text-white sm:text-2xl"
            >
              Explore All of India, Search Any Place, or Click the Map
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetIndiaView}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isOverviewZoom
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
              }`}
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All-India View</span>
            </button>

            <button
              type="button"
              onClick={handleFocusSelected}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-400/40 whitespace-nowrap cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span>Focus Pin</span>
            </button>
          </div>
        </div>

        {/* Places Search + Active Location Readout */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-start">
          <div ref={searchContainerRef} className="relative lg:col-span-6">
            <label htmlFor={searchInputId} className="sr-only">
              Search any city, town, locality, street, or address in India
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-cyan-300"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="text"
                role="combobox"
                aria-expanded={dropdownOpen && (suggestions.length > 0 || showNoResults)}
                aria-controls={listboxId}
                aria-autocomplete="list"
                value={searchValue}
                onChange={(e) => {
                  setSearchValue(e.target.value);
                  setDropdownOpen(true);
                  setHighlightedIdx(-1);
                  if (mapActionError) setMapActionError(null);
                }}
                onFocus={() => {
                  if (searchValue.trim().length >= 2) setDropdownOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search any city, town, locality, street, or address in India..."
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
              {(suggestionsLoading || placeFetchLoading) && (
                <Loader2
                  className="absolute right-9 h-4 w-4 animate-spin text-cyan-300"
                  aria-label="Searching Indian places"
                />
              )}
              {searchValue.length > 0 && (
                <button
                  type="button"
                  aria-label="Clear place search"
                  onClick={() => {
                    setSearchValue('');
                    setDropdownOpen(false);
                    resetSession();
                  }}
                  className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {dropdownOpen && suggestions.length > 0 && (
              <ul
                id={listboxId}
                role="listbox"
                aria-label="Matching locations in India"
                className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-cyan-400/30 bg-[#09111c] p-1.5 shadow-2xl"
              >
                {suggestions.map((suggestion, idx) => {
                  const pred = suggestion.placePrediction;
                  if (!pred) return null;
                  const mainText = pred.mainText?.text || pred.text.text;
                  const secondaryText = pred.secondaryText?.text || '';
                  const isActive = idx === highlightedIdx;

                  return (
                    <li
                      key={pred.placeId || idx}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void handleSelectPrediction(suggestion);
                      }}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-cyan-500/20 text-white'
                          : 'text-slate-200 hover:bg-slate-800/80'
                      }`}
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{mainText}</p>
                        {secondaryText && (
                          <p className="truncate text-xs text-slate-400">{secondaryText}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {showNoResults && (
              <div
                role="status"
                className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-700 bg-[#09111c] px-3.5 py-3 text-xs text-slate-300 shadow-xl"
              >
                No matching places found in India for &ldquo;{searchValue.trim()}&rdquo;. You can also pan and click anywhere on the map directly.
              </div>
            )}

            {(suggestionsError || mapActionError) && (
              <p role="alert" className="mt-1.5 text-xs text-amber-300">
                {mapActionError || suggestionsError}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-700/70 bg-slate-950 px-4 py-2.5 sm:flex-row sm:items-center lg:col-span-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: activeHex }}
                  aria-hidden="true"
                />
                <p className="truncate text-sm font-bold text-white">
                  {selectedCity.city}
                  {selectedCity.district && selectedCity.district !== selectedCity.city
                    ? ` — ${selectedCity.district}`
                    : ''}
                </p>
                {resolvingClick && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-cyan-300 shrink-0"
                    aria-label="Resolving place name"
                  />
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-slate-400">
                {selectedCity.coordinatesLabel}
                {selectedCity.formattedAddress ? ` · ${selectedCity.formattedAddress}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 border-t border-slate-800 pt-2 sm:border-t-0 sm:pt-0">
              <div className="text-left sm:text-right">
                <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                  Simulated CPCB NAQI
                </span>
                <span className={`font-mono text-sm font-bold tabular-nums ${cityCategory.textClass}`}>
                  {cityAqi} · {cityCategory.shortLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Google Map Canvas */}
        <div className="relative overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950 h-[380px] sm:h-[440px] lg:h-[480px] w-full">
          {apiStatus === APILoadingStatus.LOADING && (
            <div className="flex h-full w-full items-center justify-center bg-slate-950 text-xs text-slate-300">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
              <span>Loading interactive Google Map of India...</span>
            </div>
          )}

          <GoogleMapView
            mapId="DEMO_MAP_ID"
            defaultCenter={INDIA_OVERVIEW_CENTER}
            defaultZoom={INDIA_OVERVIEW_ZOOM}
            gestureHandling="greedy"
            mapTypeControl={true}
            streetViewControl={false}
            fullscreenControl={true}
            zoomControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            style={{ width: '100%', height: '100%' }}
          >
            {/* Color-coded CPCB AQI pins for all 12 preset Indian cities */}
            {DEMO_LOCATIONS.filter((loc) => loc.id !== selectedCity.id).map((loc) => {
              const hex = getCpcbCategoryColorHex(loc.baseAqi);
              return (
                <AdvancedMarker
                  key={loc.id}
                  position={{ lat: loc.lat, lng: loc.lng }}
                  title={`${loc.city} — ${loc.district} (Demo NAQI ${loc.baseAqi})`}
                  onClick={() => {
                    lastCenteredIdRef.current = loc.id;
                    onSelectCity(loc);
                    setInfoOpen(true);
                    if (map) {
                      map.panTo({ lat: loc.lat, lng: loc.lng });
                      map.setZoom(11);
                      setIsOverviewZoom(false);
                    }
                  }}
                >
                  <Pin
                    background={hex}
                    borderColor="#070b12"
                    glyphColor="#070b12"
                    scale={0.9}
                  />
                </AdvancedMarker>
              );
            })}

            {/* Active Selected Location Marker */}
            <AdvancedMarker
              ref={activeMarkerRef}
              position={{ lat: selectedCity.lat, lng: selectedCity.lng }}
              title={`${selectedCity.city} (${selectedCity.coordinatesLabel})`}
              zIndex={20}
              onClick={() => setInfoOpen((prev) => !prev)}
            >
              <Pin
                background={activeHex}
                borderColor="#ffffff"
                glyphColor="#070b12"
                scale={1.3}
              />
            </AdvancedMarker>

            {infoOpen && activeMarker && (
              <InfoWindow
                anchor={activeMarker}
                maxWidth={270}
                onCloseClick={() => setInfoOpen(false)}
              >
                <div className="space-y-1 p-0.5 text-slate-900">
                  <p className="text-xs font-bold leading-snug text-slate-950">
                    {selectedCity.city}
                  </p>
                  <p className="text-[11px] leading-snug text-slate-700">
                    {selectedCity.formattedAddress || selectedCity.district}
                  </p>
                  <p className="font-mono text-[11px] text-slate-600">
                    {selectedCity.coordinatesLabel}
                  </p>
                  <p className="pt-0.5 text-[11px] font-semibold text-emerald-800">
                    Simulated Demo NAQI: {cityAqi} ({cityCategory.shortLabel})
                  </p>
                </div>
              </InfoWindow>
            )}
          </GoogleMapView>
        </div>

        <p className="text-xs text-slate-400">
          Markers are colored by simulated CPCB NAQI category (Good → Severe). Pan, zoom, search any locality in India, or click anywhere on the map to update the entire platform.
        </p>
      </div>

      {/* 12-City Quick Explorer */}
      <CityExplorerGrid selectedCity={selectedCity} onSelectCity={onSelectCity} />
    </section>
  );
}

export function IndiaMapPicker({
  apiKey,
  configLoading,
  selectedCity,
  cityAqi,
  onSelectCity,
}: IndiaMapPickerProps) {
  if (configLoading && !apiKey) {
    return (
      <section
        id="india-map"
        aria-label="Loading Google Maps configuration"
        className="bw-surface-gradient rounded-2xl border border-slate-700/60 p-6"
      >
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
          <span>Checking Google Maps Platform configuration...</span>
        </div>
      </section>
    );
  }

  if (!apiKey) {
    return (
      <MissingMapsConfigPanel
        reason="missing"
        selectedCity={selectedCity}
        onSelectCity={onSelectCity}
      />
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      region="IN"
      language="en"
      libraries={['places', 'marker']}
    >
      <InnerIndiaMap
        selectedCity={selectedCity}
        cityAqi={cityAqi}
        onSelectCity={onSelectCity}
      />
    </APIProvider>
  );
}
