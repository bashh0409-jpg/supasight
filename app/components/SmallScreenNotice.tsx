import { Monitor } from "lucide-react";

export default function SmallScreenNotice() {
  return (
    <div
      className="hidden max-md:fixed max-md:inset-0 max-md:z-[2147483647] max-md:flex max-md:items-center max-md:justify-center max-md:bg-[#111] max-md:p-4"
      role="status"
      aria-labelledby="small-screen-notice-title"
    >
      
      
      <h2 className="my-2 max-w-xs mb-4 w-full text-left text-xs font-semibold text-white">
        Please use a larger screen to access this application. This application is not optimized for small screens and may not function properly on mobile devices.
      </h2>
    </div>
  );
}
