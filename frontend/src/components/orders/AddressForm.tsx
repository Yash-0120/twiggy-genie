import { useRef, useState } from "react";

import type { FormEvent } from "react";

import {
  House,
  Briefcase,
  MapPin,
  LocateFixed,
  Loader2,
  AlertCircle,
  Save,
  X,
} from "lucide-react";

import { toast } from "sonner";

import { addressApi } from "../../api/address.api";

import { getApiErrorMessage } from "../../api/client";

import { useAuthStore } from "../../store/auth.store";

import type { City } from "../../types/auth.types";

import type { DeliveryAddress } from "../../types/checkout.types";

// ==========================================
// COMPONENT PROPS
// ==========================================

interface AddressFormProps {
  onSuccess: (address: DeliveryAddress) => void | Promise<void>;

  onCancel: () => void;
}

// ==========================================
// SUPPORTED CITIES
// ==========================================

const CITIES: City[] = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

const ADDRESS_LABELS = [
  {
    value: "Home",
    icon: House,
  },
  {
    value: "Work",
    icon: Briefcase,
  },
  {
    value: "Other",
    icon: MapPin,
  },
] as const;

const inputClass =
  "w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:opacity-50";

// ==========================================
// ADDRESS FORM COMPONENT
// ==========================================

export default function AddressForm({ onSuccess, onCancel }: AddressFormProps) {
  const profile = useAuthStore((state) => state.profile);

  const [label, setLabel] = useState("Home");

  const [customLabel, setCustomLabel] = useState("");

  const [addressLine, setAddressLine] = useState("");

  const [city, setCity] = useState<City>(profile?.city ?? "Pune");

  const [pincode, setPincode] = useState("");

  const [latitude, setLatitude] = useState("");

  const [longitude, setLongitude] = useState("");

  const [isDefault, setIsDefault] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const [isLocating, setIsLocating] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);

  const savingRef = useRef(false);

  const locationRequestRef = useRef(0);

  const isBusy = isSaving || isLocating;

  // ==========================================
  // BROWSER GEOLOCATION
  // ==========================================

  function handleCurrentLocation() {
    if (isBusy) return;

    if (!navigator.geolocation) {
      setError("Geolocation is unavailable. Enter coordinates manually.");

      return;
    }

    if (!window.isSecureContext) {
      setError("Location access requires HTTPS or localhost.");

      return;
    }

    const auth = useAuthStore.getState();

    const token = auth.token;

    const userId = auth.user?.id;

    const requestId = ++locationRequestRef.current;

    function isCurrentLocationRequest() {
      const currentAuth = useAuthStore.getState();

      return (
        locationRequestRef.current === requestId &&
        currentAuth.token === token &&
        currentAuth.user?.id === userId
      );
    }

    setIsLocating(true);

    setError(null);

    setLocationAccuracy(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!isCurrentLocationRequest()) {
          return;
        }

        setLatitude(position.coords.latitude.toFixed(6));

        setLongitude(position.coords.longitude.toFixed(6));

        setLocationAccuracy(Math.round(position.coords.accuracy));

        setIsLocating(false);

        toast.success("Location captured");
      },

      (locationError) => {
        if (!isCurrentLocationRequest()) {
          return;
        }

        setIsLocating(false);

        switch (locationError.code) {
          case 1:
            setError("Location permission denied. Enter coordinates manually.");

            break;

          case 2:
            setError("Your location could not be determined.");

            break;

          case 3:
            setError(
              "Location request timed out. Try again or enter coordinates manually.",
            );

            break;

          default:
            setError("Unable to retrieve your location.");
        }
      },

      {
        enableHighAccuracy: true,

        timeout: 15000,

        maximumAge: 0,
      },
    );
  }

  // ==========================================
  // VALIDATE AND SAVE ADDRESS
  // ==========================================

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (savingRef.current || isLocating) {
      return;
    }

    setError(null);

    const finalLabel = label === "Other" ? customLabel.trim() : label;

    const finalAddress = addressLine.trim();

    const finalPincode = pincode.trim();

    if (finalLabel.length < 2 || finalLabel.length > 50) {
      setError("Address label must contain 2–50 characters.");

      return;
    }

    if (finalAddress.length < 10 || finalAddress.length > 500) {
      setError("Enter a complete address containing 10–500 characters.");

      return;
    }

    if (!CITIES.includes(city)) {
      setError("Select a supported city.");

      return;
    }

    if (!/^[1-9]\d{5}$/.test(finalPincode)) {
      setError("Enter a valid six-digit PIN code.");

      return;
    }

    if (!latitude.trim() || !longitude.trim()) {
      setError("Capture your location or enter latitude and longitude.");

      return;
    }

    const lat = Number(latitude);

    const lng = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setError("Enter valid latitude and longitude coordinates.");

      return;
    }

    const auth = useAuthStore.getState();

    if (!auth.token || !auth.user) {
      setError("Please sign in to continue.");

      return;
    }

    const token = auth.token;

    const userId = auth.user.id;

    function isCurrentSession() {
      const currentAuth = useAuthStore.getState();

      return currentAuth.token === token && currentAuth.user?.id === userId;
    }

    savingRef.current = true;

    setIsSaving(true);

    try {
      const address = await addressApi.createAddress({
        label: finalLabel,

        addressLine: finalAddress,

        city,

        pincode: finalPincode,

        lat,

        lng,

        isDefault,
      });

      if (!isCurrentSession()) return;

      toast.success("Delivery address saved");

      try {
        await onSuccess(address);
      } catch {
        toast.error(
          "Address saved, but the address list could not be refreshed.",
        );
      }
    } catch (requestError) {
      if (!isCurrentSession()) return;

      setError(
        `${getApiErrorMessage(requestError)} ` +
          "Check your saved addresses before retrying.",
      );
    } finally {
      savingRef.current = false;

      if (isCurrentSession()) {
        setIsSaving(false);
      }
    }
  }

  // ==========================================
  // FORM UI
  // ==========================================

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-border bg-white p-4 sm:p-5"
    >
      {/* Header */}

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
            <MapPin size={22} />
          </div>

          <div>
            <h3 className="font-semibold text-text-primary">
              Add delivery address
            </h3>

            <p className="text-xs text-text-secondary">
              Where should we deliver your food?
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          aria-label="Cancel address form"
          className="rounded-lg p-2 text-text-secondary hover:bg-background disabled:opacity-50"
        >
          <X size={18} />
        </button>
      </div>

      {/* Error message */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" />

          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Address label */}

      <fieldset disabled={isBusy}>
        <legend className="mb-2 text-sm font-medium">Address label</legend>

        <div className="grid grid-cols-3 gap-2">
          {ADDRESS_LABELS.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={label === item.value}
                onClick={() => setLabel(item.value)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors ${
                  label === item.value
                    ? "border-primary bg-green-50 text-primary"
                    : "border-border text-text-secondary hover:bg-background"
                }`}
              >
                <Icon size={20} />

                {item.value}
              </button>
            );
          })}
        </div>
      </fieldset>

      {label === "Other" && (
        <label className="block space-y-2">
          <span className="text-sm font-medium">Custom address label</span>

          <input
            type="text"
            value={customLabel}
            onChange={(event) => setCustomLabel(event.target.value)}
            placeholder="Example: Hostel"
            minLength={2}
            maxLength={50}
            required
            disabled={isBusy}
            className={inputClass}
          />
        </label>
      )}

      {/* Complete address */}

      <label className="block space-y-2">
        <span className="text-sm font-medium">Complete address</span>

        <textarea
          value={addressLine}
          onChange={(event) => setAddressLine(event.target.value)}
          placeholder="Flat number, building, street and area"
          rows={3}
          minLength={10}
          maxLength={500}
          required
          disabled={isBusy}
          className={`${inputClass} resize-y`}
        />

        <span className="block text-right text-xs text-text-secondary">
          {addressLine.length}/500
        </span>
      </label>

      {/* City and PIN code */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium">City</span>

          <select
            value={city}
            onChange={(event) => setCity(event.target.value as City)}
            disabled={isBusy}
            className={inputClass}
          >
            {CITIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium">PIN code</span>

          <input
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            value={pincode}
            onChange={(event) =>
              setPincode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="411018"
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            required
            disabled={isBusy}
            className={inputClass}
          />
        </label>
      </div>

      {/* Delivery coordinates */}

      <section className="space-y-3 rounded-xl border border-border bg-background p-4">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <LocateFixed size={18} className="text-primary" />
          Delivery location
        </h4>

        <p className="text-xs leading-relaxed text-text-secondary">
          Coordinates help calculate delivery distance and estimated arrival
          time.
        </p>

        <button
          type="button"
          onClick={handleCurrentLocation}
          disabled={isBusy}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary bg-white px-3 py-2.5 text-sm font-medium text-primary hover:bg-green-50 disabled:opacity-50"
        >
          {isLocating ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <LocateFixed size={17} />
          )}

          {isLocating ? "Retrieving location..." : "Use current location"}
        </button>

        {locationAccuracy !== null && (
          <p className="text-xs text-primary">
            Location captured. Estimated accuracy: {locationAccuracy} metres.
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-2">
            <span className="text-xs font-medium">Latitude</span>

            <input
              type="number"
              step="any"
              min={-90}
              max={90}
              value={latitude}
              onChange={(event) => {
                setLatitude(event.target.value);

                setLocationAccuracy(null);
              }}
              placeholder="Enter latitude"
              required
              disabled={isBusy}
              className={inputClass}
            />
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-medium">Longitude</span>

            <input
              type="number"
              step="any"
              min={-180}
              max={180}
              value={longitude}
              onChange={(event) => {
                setLongitude(event.target.value);

                setLocationAccuracy(null);
              }}
              placeholder="Enter longitude"
              required
              disabled={isBusy}
              className={inputClass}
            />
          </label>
        </div>

        <p className="text-[11px] leading-relaxed text-text-secondary">
          Ensure these coordinates correspond to the delivery address, not just
          your current physical location.
        </p>
      </section>

      {/* Default address */}

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3">
        <input
          type="checkbox"
          checked={isDefault}
          onChange={(event) => setIsDefault(event.target.checked)}
          disabled={isBusy}
          className="h-4 w-4 accent-green-700"
        />

        <span className="text-sm font-medium">
          Set as default delivery address
        </span>
      </label>

      {/* Form actions */}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isBusy}
          className="flex-1 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-background disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={isBusy}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Save size={18} />
          )}

          {isSaving ? "Saving..." : "Save Address"}
        </button>
      </div>
    </form>
  );
}
