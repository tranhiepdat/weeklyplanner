import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { themes } from "./Header";
import { scene } from "../lib/skin";

const cards = {
  cozy: ["Quầy thư đầu hẻm", "Mực ôm lá thư đầu ngày bên ly cà phê phin dưới giàn hoa giấy."],
  cutie: ["Tiệm bánh Mây Hồng", "Thỏ Bông bắt kem lên chiếc bánh hình phong thư có dấu sáp bằng dâu tây."],
  dark: ["Chuyến thư ven biển", "Én đeo kính cam, mang túi thư lướt qua đoàn tàu bên bờ biển."],
  cosmic: ["Bưu điện trên lưng cá voi", "Cá voi chở một tòa tháp sáng đèn qua dải sao."],
  koi: ["Thuyền thư qua hồ", "Cá chép dẫn chiếc thuyền giấy chở thư qua cầu cong."],
  lunar: ["Bưu cục nửa đêm", "Mèo trực đêm bên hòm thư đỏ dưới trăng và đèn phố."],
  light: ["Thư bình an", "Bồ câu trắng mang cành ô liu và phong thư trước ô kính hoa hồng."],
  nature: ["Hòm thư dưới tán cây", "Chim cổ đỏ mang thư về bưu cục nhỏ trong thân cây."],
};
const keys = Object.keys(themes);
const number = (n) => String(n).padStart(2, "0");

export default function Postcards({ theme, change, live }) {
  const [index, setIndex] = useState(() => keys.indexOf(theme));
  const key = keys[index];
  const [title, description] = cards[key];
  function turn(step) {
    setIndex((i) => (i + step + keys.length) % keys.length);
  }
  useEffect(() => {
    function navigate(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      turn(e.key === "ArrowLeft" ? -1 : 1);
    }
    window.addEventListener("keydown", navigate);
    return () => window.removeEventListener("keydown", navigate);
  }, []);

  return (
    <div className="modal-body">
      <figure className="postcard" data-skin={key} aria-live="polite" aria-atomic="true">
        <img key={key} src={scene(key, live)} width="360" height="240" alt={description} />
        <figcaption>
          <div>
            <small>
              {number(index + 1)} / {number(keys.length)} · {themes[key]}
            </small>
            <h3>{title}</h3>
          </div>
          <img className="stamp" width="48" height="48" src={"/buddies/" + key + ".svg"} alt="" />
        </figcaption>
      </figure>
      <div className="postcard-controls">
        <button className="plain" aria-label="Tranh trước" onClick={() => turn(-1)}>
          <ChevronLeft size={21} />
        </button>
        {key === theme ? (
          <span>
            <Check size={16} />
            Đang dùng
          </span>
        ) : (
          <button className="primary" onClick={() => change(key)}>
            Dùng {themes[key]}
          </button>
        )}
        <button className="plain" aria-label="Tranh tiếp theo" onClick={() => turn(1)}>
          <ChevronRight size={21} />
        </button>
      </div>
    </div>
  );
}
