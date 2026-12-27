interface FoodSkeletonProps {
  count?: number;
}

export default function FoodSkeleton({ count = 6 }: FoodSkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading food results"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-border bg-white shadow-card motion-safe:animate-pulse"
        >
          {/* Cover placeholder */}
          <div className="h-28 bg-gray-100" />

          <div className="space-y-4 p-4">
            {/* Title */}
            <div className="h-5 w-3/4 rounded-md bg-gray-200" />

            {/* Restaurant name */}
            <div className="h-3 w-1/2 rounded-md bg-gray-100" />

            {/* Rating and ETA */}
            <div className="flex gap-3">
              <div className="h-4 w-16 rounded-md bg-gray-100" />

              <div className="h-4 w-20 rounded-md bg-gray-100" />
            </div>

            {/* Allergen details */}
            <div className="h-10 rounded-lg bg-gray-100" />

            {/* Price and button */}
            <div className="flex items-center justify-between border-t border-border pt-3">
              <div className="h-6 w-20 rounded-md bg-gray-200" />

              <div className="h-9 w-20 rounded-xl bg-gray-200" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
