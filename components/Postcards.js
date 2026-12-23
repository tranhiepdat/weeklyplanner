import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { themeGroups, themes, scene } from "../lib/skin";

const cards = {
  trail: ["Bước chân trong vườn", "Chú chim đeo ba lô đỏ đi ngang cánh đồng hoa đang ngái ngủ."],
  tide: ["Một thoáng bình yên", "Nụ cười xanh biếc trên mặt nước."],
  lime: ["Thăng bằng", "Những khối hình đen và xanh chanh giữ thăng bằng trên một lá cờ."],
  haze: ["Sớm mai", "Bạn nhỏ màu xanh còn ngái ngủ trong làn sương mỏng."],
  peach: ["Vườn đào", "Chú ếch má hồng ngồi trước bông hoa màu đào."],
  aura: ["Gợn sóng", "Nụ cười tỏa nắng trên làn sóng màu tím."],
  radish: ["Giỏ táo đầu mùa", "Mèo đen nháy mắt sau miếng táo, bên những ngôi sao vàng."],
  apple: ["Cửa sổ vườn táo", "Quả táo đỏ nhấp nhô trên nền ca-rô xanh nhạt."],
  meadow: ["Một ngày ngoài đồng", "Nhóm bạn nhỏ nghỉ dưới tán sồi bên bờ suối."],
  ribbon: ["Nơ và cúc trắng", "Mèo trắng cầm đũa phép hình tim trên dải ruy băng hồng."],
  radar: ["Bắt sóng vườn sao", "Đĩa bay mỉm cười chiếu sáng những bông tulip hồng trên quỹ đạo xanh chanh."],
  flight: ["Chuyến bay mùa hạ", "Cô bạn tóc bạc bên cánh máy bay trên nền trời xanh."],
  cozy: ["Mực và miếng táo", "Mèo Mực ló đầu bên miếng táo đỏ, giơ chân chào và chớp đôi mắt tròn."],
  cutie: ["Lá thư nơ hồng", "Mèo Mơ vẫy đũa phép trái tim bên phong thư thắt nơ hồng."],
  light: ["Thư bình an", "Bồ câu trắng mang cành ô liu và phong thư trước ô kính hoa hồng."],
  nature: ["Dưới tán sồi", "Mèo đội mũ rơm và thỏ quàng khăn ngắm bướm dưới tán sồi bên bờ suối."],
};
const books = themeGroups.map(([, group]) => Object.keys(group));
const number = (n) => String(n).padStart(2, "0");

export default function Postcards({ theme, change, live }) {
  const keys = books.find((book) => book.includes(theme));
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
