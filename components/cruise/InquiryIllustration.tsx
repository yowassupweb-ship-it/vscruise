import Image from "next/image";
import illustration from "@/public/assets/img/cruise-inquiry.png";
import "./inquiry-illustration.css";

export default function InquiryIllustration() {
  return (
    <div className="inquiry-illustration">
      <Image
        src={illustration}
        alt=""
        sizes="(max-width: 760px) 125vw, (max-width: 1200px) 54vw, 645px"
      />
    </div>
  );
}
