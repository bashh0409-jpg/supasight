import React from "react";
import { BsBehance, BsDribbble, BsInstagram } from "react-icons/bs";
import { TiSocialDribbble } from "react-icons/ti";

const Footer = () => {
  return (
    <div className="w-full h-[50vh] bg-black/5 p-4 grid grid-cols-1 md:grid-cols-2">
      <p>Supasight</p>
      <div>
        <a href="mailto:hi@supasight.com" className="font-semibold text-4xl">
          hi@supasight.com
        </a>
        <div className="flex gap-8">
          <button>
            <BsInstagram size={30} />
          </button>
          <button>
            <BsBehance size={40} />
          </button>
          <button>
            <TiSocialDribbble size={30} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Footer;
