import Link from "next/link";
import React from "react";

const Navbar = () => {
  return (
    <div className="absolute flex z-100 w-full justify-between top-0 left-0 text-white p-4 fixed">
      <p className="font-semibold text-sm capitalize">Supasight</p>
      <Link
        href="/signin"
        className="font-semibold cursor-pointer text-sm capitalize"
      >
        sign in
      </Link>


    </div>
  );
};

export default Navbar;
