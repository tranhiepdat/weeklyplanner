import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { themes } from "./Header";
import { scene } from "../lib/skin";

const cards = {
  cozy: ["Quầy thư đầu hẻm", "Mực ôm lá thư đầu ngày bên ly cà phê phin dưới giàn hoa giấy."],
  cutie: ["Tiệm bánh Mây Hồng", "Thỏ Bông bắt kem lên chiếc bánh hình phong thư có dấu sáp bằng dâu tây."],
  dark: ["Vườn thủy tinh", "Sứa trong veo lướt giữa rạn san hô dưới những vệt nắng xuyên mặt nước."],
  cosmic: [
    "Đêm hội bên sông Hoài",
    "Đèn lồng soi bóng xuống sông, thuyền nhỏ lướt qua những mái nhà phố Hội.",
  ],
  koi: ["Qua đèo tuyết", "Đoàn tàu đỏ băng qua cầu cạn giữa những đỉnh núi tuyết của dãy Alps."],
  lunar: ["Mặt đĩa lúc nửa đêm", "Đĩa than xoay dưới kim đọc bên đồng hồ đo âm lượng trong phòng thu."],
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
