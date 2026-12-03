import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  ChevronRight,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Star,
  Store,
} from 'lucide-react';
import { Outlet } from '../types';
import { formatRupiah } from '../utils/formatters';

interface OutletMapSectionProps {
  outlets: Outlet[];
  customerLocation: string;
  focusedOutletId: string | null;
  onSelectOutletForBooking: (outlet: Outlet) => void;
  onLocationChange?: (label: string) => void;
  onNotify?: (msg: string) => void;
}

interface ResolvedCoords {
  lat: number;
  lng: number;
}

const DEFAULT_JAKARTA_VIEW: ResolvedCoords = { lat: -6.244, lng: 106.798 };

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { status?: string | number; code?: string | number; message?: string };
  const msg = String(anyErr.message ?? '').toUpperCase();
  const status = String(anyErr.status ?? anyErr.code ?? '').toUpperCase();
  return (
    status === '429' ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT' ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QUOTA')
  );
}

function triggerQuotaBannerIfNeeded(err: unknown) {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

interface OutletMarkerItemProps {
  outlet: Outlet;
  position: ResolvedCoords;
  isSelected: boolean;
  zIndex: number;
  onMarkerMount: (
    outletId: string,
    marker: google.maps.marker.AdvancedMarkerElement | null
  ) => void;
  onMarkerSelect: (
    outlet: Outlet,
    marker: google.maps.marker.AdvancedMarkerElement
  ) => void;
}

const OutletMarkerItem: React.FC<OutletMarkerItemProps> = ({
  outlet,
  position,
  isSelected,
  zIndex,
  onMarkerMount,
  onMarkerSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  useEffect(() => {
    onMarkerMount(outlet.id, marker);
  }, [marker, outlet.id, onMarkerMount]);

  const handleClick = useCallback(() => {
    if (marker) {
      onMarkerSelect(outlet, marker);
    }
  }, [marker, outlet, onMarkerSelect]);

  const lowestPrice = outlet.services[0]?.price;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={position}
      title={outlet.name}
      zIndex={zIndex}
      anchorPoint={AdvancedMarkerAnchorPoint.BOTTOM}
      onClick={handleClick}
    >
      <div className="flex flex-col items-center cursor-pointer group select-none">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-md transition-transform group-hover:scale-105 ${
            isSelected
              ? 'bg-[#00A8E8] text-white border-[#072C47] scale-105'
              : outlet.isOpen
                ? 'bg-[#0A3D62] text-white border-white/90'
                : 'bg-slate-600 text-slate-100 border-white/80'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              outlet.isOpen ? 'bg-emerald-400' : 'bg-rose-400'
            }`}
          />
          <Store className="w-3.5 h-3.5 shrink-0" />
          <div className="leading-tight">
            <span className="block text-[11px] font-bold whitespace-nowrap">
              {outlet.name}
            </span>
            {lowestPrice !== undefined && (
              <span className="block text-[10px] opacity-90 whitespace-nowrap tabular-nums">
                {outlet.isOpen ? `Mulai ${formatRupiah(lowestPrice)}` : 'Tutup'}
              </span>
            )}
          </div>
        </div>
        <div
          className={`w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[7px] -mt-[1px] ${
            isSelected
              ? 'border-t-[#00A8E8]'
              : outlet.isOpen
                ? 'border-t-[#0A3D62]'
                : 'border-t-slate-600'
          }`}
        />
      </div>
    </AdvancedMarker>
  );
};

interface MapWorkspaceProps {
  outlets: Outlet[];
  customerLocation: string;
  focusedOutletId: string | null;
  onSelectOutletForBooking: (outlet: Outlet) => void;
  onLocationChange?: (label: string) => void;
  onNotify?: (msg: string) => void;
}

const MapWorkspace: React.FC<MapWorkspaceProps> = ({
  outlets,
  customerLocation,
  focusedOutletId,
  onSelectOutletForBooking,
  onLocationChange,
  onNotify,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const coreLib = useMapsLibrary('core');
  const loadingStatus = useApiLoadingStatus();

  const [outletPositions, setOutletPositions] = useState<
    Record<string, ResolvedCoords>
  >({});
  const [userPin, setUserPin] = useState<{
    coords: ResolvedCoords;
    label: string;
  } | null>(null);
  const [selectedOutlet, setSelectedOutlet] = useState<Outlet | null>(null);
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([]);
  const [isSearching, setIsSearching] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const resolvedIdsRef = useRef<Record<string, boolean>>({});
  const markerInstancesRef = useRef<
    Record<string, google.maps.marker.AdvancedMarkerElement | null>
  >({});

  const handleMarkerMount = useCallback(
    (
      outletId: string,
      marker: google.maps.marker.AdvancedMarkerElement | null
    ) => {
      markerInstancesRef.current[outletId] = marker;
    },
    []
  );

  // Resolve coordinates for the selected customer location area via Places API (New)
  useEffect(() => {
    if (!placesLib || !map || !customerLocation) return;

    let cancelled = false;
    const resolveArea = async () => {
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: `${customerLocation}, Indonesia`,
          fields: ['location', 'viewport', 'displayName'],
          maxResultCount: 1,
          language: 'id',
          region: 'ID',
        });
        if (cancelled) return;
        const place = places?.[0];
        if (place?.viewport) {
          map.fitBounds(place.viewport);
        } else if (place?.location) {
          map.panTo(place.location);
          map.setZoom(14);
        }
      } catch (err) {
        triggerQuotaBannerIfNeeded(err);
      }
    };

    void resolveArea();
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, customerLocation]);

  // Resolve real coordinates for outlet addresses dynamically via Places API (New)
  useEffect(() => {
    if (!placesLib) return;
    let cancelled = false;

    const pendingOutlets = outlets.filter(
      (o) => !outletPositions[o.id] && !resolvedIdsRef.current[o.id]
    );
    if (pendingOutlets.length === 0) return;

    const resolveOutlets = async () => {
      for (const outlet of pendingOutlets) {
        if (cancelled) return;
        try {
          let { places } = await placesLib.Place.searchByText({
            textQuery: `${outlet.address}, ${outlet.area}, Jakarta, Indonesia`,
            fields: ['location', 'displayName'],
            maxResultCount: 1,
            language: 'id',
            region: 'ID',
          });

          if (!places?.length && !cancelled) {
            const fallback = await placesLib.Place.searchByText({
              textQuery: `${outlet.area}, Jakarta, Indonesia`,
              fields: ['location', 'displayName'],
              maxResultCount: 1,
              language: 'id',
              region: 'ID',
            });
            places = fallback.places;
          }

          if (cancelled) return;
          const loc = places?.[0]?.location;
          if (loc) {
            resolvedIdsRef.current[outlet.id] = true;
            const coords: ResolvedCoords = {
              lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
              lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
            };
            setOutletPositions((prev) => ({
              ...prev,
              [outlet.id]: coords,
            }));
          }
        } catch (err) {
          triggerQuotaBannerIfNeeded(err);
        }
      }
    };

    void resolveOutlets();
    return () => {
      cancelled = true;
    };
  }, [placesLib, outlets, outletPositions]);

  // Focus map when user clicks "Peta" on an outlet card
  useEffect(() => {
    if (!focusedOutletId || !map) return;
    const coords = outletPositions[focusedOutletId];
    const targetOutlet = outlets.find((o) => o.id === focusedOutletId);
    if (coords && targetOutlet) {
      map.panTo(coords);
      map.setZoom(15);
      setSelectedOutlet(targetOutlet);
      const markerInstance = markerInstancesRef.current[focusedOutletId];
      if (markerInstance) {
        setSelectedMarker(markerInstance);
      }
    }
  }, [focusedOutletId, map, outletPositions, outlets]);

  // Fit bounds when outlets resolve and no specific outlet is focused
  useEffect(() => {
    if (!map || !coreLib || focusedOutletId) return;
    const coordsList = outlets
      .map((o) => outletPositions[o.id])
      .filter((c): c is ResolvedCoords => Boolean(c));
    if (coordsList.length < 2) return;

    const bounds = new coreLib.LatLngBounds();
    coordsList.forEach((c) => bounds.extend(c));
    if (userPin) bounds.extend(userPin.coords);
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  }, [map, coreLib, outletPositions, outlets, focusedOutletId, userPin]);

  // Autocomplete search input via AutocompleteSuggestion + SessionToken
  useEffect(() => {
    if (!placesLib) return;
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }

    if (!sessionTokenRef.current) {
      sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = window.setTimeout(async () => {
      try {
        const res =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input: trimmed,
            sessionToken: sessionTokenRef.current ?? undefined,
            includedRegionCodes: ['id'],
            language: 'id',
          });
        if (!cancelled) {
          setSuggestions(res.suggestions ?? []);
          setMapError(null);
        }
      } catch (err) {
        triggerQuotaBannerIfNeeded(err);
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, searchInput]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!suggestion.placePrediction || !map) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      if (place.location) {
        const coords: ResolvedCoords = {
          lat:
            typeof place.location.lat === 'function'
              ? place.location.lat()
              : Number(place.location.lat),
          lng:
            typeof place.location.lng === 'function'
              ? place.location.lng()
              : Number(place.location.lng),
        };
        const label =
          place.displayName ||
          place.formattedAddress ||
          suggestion.placePrediction.text.text;
        setUserPin({ coords, label });
        if (place.viewport) {
          map.fitBounds(place.viewport);
        } else {
          map.panTo(coords);
          map.setZoom(15);
        }
        onLocationChange?.(label);
        onNotify?.(`Peta diarahkan ke ${label}.`);
      }
      setSearchInput('');
      setSuggestions([]);
      sessionTokenRef.current = null;
    } catch (err) {
      triggerQuotaBannerIfNeeded(err);
      setMapError('Tidak dapat memuat detail lokasi tersebut.');
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      onNotify?.('Browser Anda tidak mendukung akses lokasi GPS.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserPin({ coords, label: 'Lokasi Saya Saat Ini' });
        if (map) {
          map.panTo(coords);
          map.setZoom(15);
        }
        onNotify?.('Lokasi Anda berhasil ditampilkan pada peta.');
      },
      () => {
        onNotify?.('Izin lokasi ditolak atau tidak tersedia.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMarkerSelect = useCallback(
    (outlet: Outlet, marker: google.maps.marker.AdvancedMarkerElement) => {
      setSelectedOutlet(outlet);
      setSelectedMarker(marker);
    },
    []
  );

  const sortedOutlets = useMemo(() => {
    return outlets
      .map((outlet) => ({
        outlet,
        coords: outletPositions[outlet.id],
      }))
      .filter(
        (item): item is { outlet: Outlet; coords: ResolvedCoords } =>
          Boolean(item.coords)
      )
      .sort((a, b) => b.coords.lat - a.coords.lat);
  }, [outlets, outletPositions]);

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <div className="h-[340px] rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center p-6 text-center gap-2">
        <MapPin className="w-8 h-8 text-slate-400" />
        <p className="text-sm font-semibold text-slate-800">
          Peta Google Maps gagal dimuat
        </p>
        <p className="text-xs text-slate-500 max-w-md">
          Periksa koneksi internet atau konfigurasi API key Google Maps Platform
          Anda.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Map Controls: Place Search + Geolocation */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari jalan, perumahan, atau area penjemputan di Google Maps..."
            aria-label="Cari lokasi di Google Maps"
            className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
          />
          {suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-slate-200 shadow-lg z-30 max-h-56 overflow-y-auto divide-y divide-slate-100">
              {suggestions.map((suggestion, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => void handleSelectSuggestion(suggestion)}
                    className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-sky-50 transition-colors flex items-start gap-2"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#00A8E8] shrink-0 mt-0.5" />
                    <span className="text-slate-800">
                      {suggestion.placePrediction?.text.text}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {isSearching && (
            <span className="sr-only">Mencari saran alamat...</span>
          )}
        </div>

        <button
          type="button"
          onClick={handleUseMyLocation}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0A3D62] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <LocateFixed className="w-4 h-4 text-[#00A8E8]" />
          <span>Lokasi Saya</span>
        </button>
      </div>

      {mapError && (
        <p className="text-xs text-rose-600 font-medium">{mapError}</p>
      )}

      {/* Quick Partner Markers Bar */}
      {outlets.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
            Tanda Mitra:
          </span>
          {outlets.map((outlet) => {
            const hasCoords = Boolean(outletPositions[outlet.id]);
            const isSelected = selectedOutlet?.id === outlet.id;
            return (
              <button
                key={outlet.id}
                type="button"
                disabled={!hasCoords}
                onClick={() => {
                  const coords = outletPositions[outlet.id];
                  if (coords && map) {
                    map.panTo(coords);
                    map.setZoom(15);
                    setSelectedOutlet(outlet);
                    const markerInstance = markerInstancesRef.current[outlet.id];
                    if (markerInstance) setSelectedMarker(markerInstance);
                  }
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                  isSelected
                    ? 'bg-[#00A8E8] text-white border-[#00A8E8]'
                    : hasCoords
                      ? 'bg-white hover:bg-sky-50 text-[#0A3D62] border-slate-200'
                      : 'bg-slate-50 text-slate-400 border-slate-200 cursor-wait'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    outlet.isOpen ? 'bg-emerald-500' : 'bg-rose-400'
                  }`}
                />
                <Store className="w-3 h-3" />
                <span>{outlet.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Explicit sized container (CF2) */}
      <div className="w-full h-[340px] sm:h-[400px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={DEFAULT_JAKARTA_VIEW}
          defaultZoom={12}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={true}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={() => setSelectedOutlet(null)}
        >
          {userPin && (
            <AdvancedMarker
              position={userPin.coords}
              title={userPin.label}
              zIndex={900}
            >
              <Pin
                background="#10B981"
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
              />
            </AdvancedMarker>
          )}

          {sortedOutlets.map(({ outlet, coords }, idx) => {
            const isSelected = selectedOutlet?.id === outlet.id;
            return (
              <OutletMarkerItem
                key={outlet.id}
                outlet={outlet}
                position={coords}
                isSelected={isSelected}
                zIndex={isSelected ? 1000 : idx + 1}
                onMarkerMount={handleMarkerMount}
                onMarkerSelect={handleMarkerSelect}
              />
            );
          })}

          {selectedOutlet && selectedMarker && (
            <InfoWindow
              anchor={selectedMarker}
              maxWidth={270}
              onCloseClick={() => setSelectedOutlet(null)}
            >
              <div className="p-1 space-y-2 text-slate-900">
                <div>
                  <p className="text-sm font-bold text-[#0A3D62]">
                    {selectedOutlet.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {selectedOutlet.address}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      selectedOutlet.isOpen
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {selectedOutlet.isOpen ? 'Buka' : 'Tutup'}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-0.5 font-medium">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {selectedOutlet.rating.toFixed(1)}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">
                    Ongkir {formatRupiah(selectedOutlet.shippingFee)}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {selectedOutlet.isOpen && (
                    <button
                      type="button"
                      onClick={() => onSelectOutletForBooking(selectedOutlet)}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <span>Pesan</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${selectedOutlet.name} ${selectedOutlet.address}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3 text-[#00A8E8]" />
                    <span>Rute</span>
                  </a>
                </div>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0A3D62]" />
            Outlet Buka
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
            Outlet Tutup
          </span>
          {userPin && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Titik Lokasi Anda
            </span>
          )}
        </div>
        <span>Klik pin outlet untuk lihat detail & pesan jemput.</span>
      </div>
    </div>
  );
};

export const OutletMapSection: React.FC<OutletMapSectionProps> = (props) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 text-center space-y-1.5">
        <p className="text-sm font-semibold text-[#0A3D62]">
          Google Maps Belum Dikonfigurasi
        </p>
        <p className="text-xs text-slate-500">
          Kunci API Google Maps belum tersedia pada lingkungan aplikasi.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Peta Lokasi Mitra Laundry"
      className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#0A3D62] flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#00A8E8]" />
            <span>Peta Mitra Laundry (Google Maps)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Temukan titik outlet mitra di sekitar {props.customerLocation} atau
            cari alamat penjemputan Anda.
          </p>
        </div>
      </div>

      <APIProvider
        apiKey={apiKey}
        libraries={['places', 'marker', 'core']}
        language="id"
        region="ID"
      >
        <MapWorkspace {...props} />
      </APIProvider>
    </section>
  );
};
