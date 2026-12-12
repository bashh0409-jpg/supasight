import React from "react";

const Navbar = () => {
  return (
    <div className="absolute flex z-100 w-full justify-between top-0 left-0 text-white p-2 fixed">
      <p className="font-semibold text-sm capitalize">Supasight</p>
      <div className="flex gap-2">
        {" "}

        <a href="/signin" className="font-semibold cursor-pointer text-sm capitalize">
          sign in
        </a>
      </div>
    </div>
  );
};

export default Navbar;
