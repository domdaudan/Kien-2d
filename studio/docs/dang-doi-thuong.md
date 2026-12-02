# Dạng "đi phố": hoạt hình webtoon, nhân vật vẽ bằng AI, cử động bằng code

Khổ ngang 1920 x 1080. Nhân vật và phối cảnh (phố, quán, phòng) do AI vẽ trên máy bằng ComfyUI. Code làm phần còn lại: tách
lớp, nhép miệng theo giọng, chớp mắt, nét mặt, đi ngang phố, đi về phía máy quay, cắt cảnh, phụ đề, âm thanh. Mỗi tập không
cần viết code: `npm run direct` dựng các cảnh từ `blocking` và `direction` trong `episode.json`.

**Cần:** ComfyUI và model vẽ (`./cai-dat.sh` cài sẵn, khoảng 10 GB), VoiceStudio. Mọi lệnh chạy trong `studio/`.
Không tốn credit: vẽ, lồng tiếng và âm thanh đều chạy trên máy (âm thanh lấy từ thư viện `library/sfx`).

## Quy trình

```
dự án  →  nhân vật  →  bối cảnh  →  kịch bản (duyệt)  →  giọng  →  direct + plan  →  storyboard (duyệt)  →  âm thanh  →  bản cuối
```

### 1. Tạo dự án và tập đầu tiên

```bash
npm run new -- <du-an> <ma-tap> --form slice-of-life --style webtoon --render puppet
```
- `--form`: `drama`, `slice-of-life`, `comedy`... (`schema/forms.json`, luật viết ở `docs/script.md`).
- `--style`: kiểu vẽ, xem ảnh mẫu ở `schema/style-samples/`. Dạng này đã thử với `webtoon`.
- Ghi nơi chốn và thời đại vào `"setting"` của `projects/<du-an>/project.json`. Không ghi thì AI vẽ phố cổ châu Âu:
  ```json
  "setting": {"place": "in Vietnam, present day, Vietnamese people with Vietnamese faces, Vietnamese places, buildings and everyday things",
              "avoid": "europe, european, old town, vintage, japan, korea, text, letters, writing on signs"}
  ```

### 2. Nhân vật (mỗi người một thư mục `projects/<du-an>/cast/<ma>/`)

Mã nhân vật trùng mã người nói trong kịch bản (ví dụ `a`, `b`). Bật ComfyUI ở một cửa sổ khác: `npm run comfy`.

1. **Vẽ bản chính diện:** đứng thẳng, nền trắng, hai tay buông xa thân, quần áo đơn giản (chi tiết nhỏ như huy hiệu sẽ không giữ được).
   Prompt ngắn, vẽ 4 seed rồi chọn, sau đó vẽ lại cho nét (`--refine`, gấp đôi cỡ, khoảng 9 phút):
   ```bash
   npm run art -- out/art/a a "1boy, short black hair, blue polo shirt, dark pants, standing, front view, white background" --style webtoon --seeds 1 2 3 4
   npm run art -- out/art/a a "<cùng prompt>" --style webtoon --refine out/art/a/a_3.png
   ```
2. **Miệng:** `npm run faces -- <ban-ve.png> out/faces/a --subject "1boy, short black hair" --style webtoon`, thêm một mặt trống (không mắt, không mày):
   `npm run faces -- <ban-ve.png> out/faces/a --subject "..." --style webtoon --denoise 1 --only blank`. Mắt, mày, nước mắt, má hồng do code vẽ.
3. **Tách lớp:** `npm run prep -- <ban-ve.png> ../projects/<du-an>/cast/a --faces out/faces/a`, rồi **mở `check.png` và `check_head.png` để xem**.
   Đầu được cắt theo đường hàm, nên đầu gật, nghiêng được.
4. **Tư thế tay (tùy chọn):** chọn tư thế giấu ngón tay (khoanh tay, chắp sau lưng, đút túi, cầm đồ), vì tư thế lộ ngón tay
   đều hỏng. Vẽ lại phần áo cùng hai tay trên nền xanh: `npm run redraw -- ... --poly "<cả áo và hai tay>" --backdrop "#00A651" --denoise 1 --seeds 1 2 3 4 5 6 7 8`,
   rồi `npm run pose -- <tu-the.png> ../projects/<du-an>/cast/a <ten>`. Trong kịch bản: `"gesture": "<ten>"`.
5. **Đi ngang phố (tùy chọn):** cần dáng nghiêng vẽ sạch (`npm run art --refine`), ba tư thế bước (`forward`, `pass`, `back`)
   làm bằng `npm run swing`, tay vung khoảng 15 độ, rồi `npm run redraw`. Cắt nền bằng `npm run cutout -- ... --no-peel` vào
   `cast/<ma>/walk/` kèm `steps.json` (`size`, `hip`, `lean`, `poses`). Dáng nghiêng quay mặt sang trái.

Xem lại cả bộ nét mặt: `npm run studio`, mở composition của dự án (khai trong `projects/<du-an>/compositions.tsx`, nếu có).

### 3. Bối cảnh, phối cảnh (`projects/<du-an>/scenes/<noi>/`)

Mỗi bối cảnh cần ít nhất hai bức tường cho hai hướng nhìn: `wide.png` (sau lưng người bên phải) và `opposite.png` (sau
lưng người bên trái). Luôn thêm `--scene --project <du-an>` để AI vẽ đúng nơi chốn và thời đại:

```bash
npm run art -- out/art/quan wide "small cafe interior, wooden counter, warm light, teal walls" --style webtoon --scene --project <du-an> --seeds 1 2 3 4
```
- **Phố Việt Nam nhìn dọc phố:** dựng khung nhà ống, cột điện, dây điện bằng `npm run guide -- out/guide.png --seed 3`, rồi vẽ đè lên với
  `--control out/guide.png --control-strength 0.45 --control-end 0.4` (vẽ 8 seed). Ghi màu riêng của từng nhà vào prompt.
  Không dùng ảnh chụp thật làm khung: AI sẽ bám cả người, xe, cây.
- **Vẽ lại cho nét** tới 2688 px ngang (`--refine <anh> --refine-denoise 0.3`, khoảng 15 phút), để cảnh cận không bị phóng to mờ.
  Luôn cắt thử ở đúng độ zoom của cảnh quay trước khi coi là đạt.
- **Chữ trên biển hiệu:** AI không viết được tiếng Việt, nên vẽ biển trống, rồi `npm run signs -- <anh-trong.png> signs.json <anh.png>`
  (font Be Vietnam Pro trong `library/fonts`). Chỉ dùng tên không trùng cửa hàng có thật.
- **Đi ngang phố:** `scenes/<noi>/walk.json` gồm `street` (ảnh rộng), `width`, `speed`, `along` (ảnh nhìn dọc phố cho cảnh đi về phía
  máy quay), và `passing` (đồ vật trôi qua ở lớp trước, lớp sau: đồ vẽ riêng, không thêm `--scene`, cắt bằng `npm run cutout -- ... --trim`).
- **Đứng cả người trên nền:** `npm run ground` làm bản đồ độ sâu cho `--depth`, rồi đặt `ground.json` cạnh ảnh.

### 4. Kịch bản

Viết trong `projects/<du-an>/episodes/<ma-tap>/episode.json`. Mỗi câu có `speaker`. `direction` có đúng một mục cho mỗi câu:

```json
"voices": {"a": {"design": "male, young adult, moderate pitch", "seed": 52, "ref": "library/voices/<du-an>-a"}},
"script": [{"beat": "setup", "speaker": "a", "text": "Muộn mất rồi."}, {"beat": "reply", "speaker": "b", "text": "Cậu đi bộ hay đi bò thế?"}],
"blocking": {
  "pho":  {"layout": "walking", "who": "a", "dir": 1, "place": "<du-an>/scenes/pho", "ambience": "campus_day"},
  "quan": {"layout": "facing", "left": "a", "right": "b", "walls": {"a": "opposite", "b": "wide"}, "place": "<du-an>/scenes/quan"}
},
"direction": [{"walk": "past"}, {"scene": "quan", "emotion": "smug"}],
"captions": true
```
- `emotion`: một nét mặt có sẵn: `neutral`, `smile`, `happy`, `sad`, `crying`, `angry`, `surprised`, `shy`, `worried`, `smug`, `comic_shock`, `comic_angry` (`FACES` trong `src/engine/puppet.tsx`).
- `gesture`, `stress` (chữ được nhấn), `size` (`wide`, `medium`, `close`, `full`), `walk` (`past` khi đi ngang, `toward` khi đi về phía máy, nói được), `effect`, `mood`, `react`:
  giải thích đầy đủ ở đầu `scripts/direct.py`.
- Luật dàn cảnh (`docs/script.md`, mục Staging): một cảnh giữ một trục; cảnh chuyển động chỉ quay từ thắt lưng trở lên;
  cảnh thấy chân thì nhân vật đứng yên; muốn "đến nơi" thì cắt sang cảnh hai người đã đứng sẵn.

```bash
npm run check -- <ma-tap>                # dạng, độ dài, dàn cảnh
npm run approve -- <ma-tap> script       # sau khi người duyệt đồng ý
```

### 5. Giọng, cảnh, storyboard

```bash
npm run voice -- <ma-tap>      # VoiceStudio trên máy; ĐỌC dòng "heard" (whisper nghe gì) và nghe lại
npm run direct -- <ma-tap>     # dựng shots, edit, âm thanh nền từ blocking + direction
npm run plan -- <ma-tap>       # lịch cắt cảnh theo giọng
npm run typecheck
npm run stills -- <ma-tap> && npm run board -- <ma-tap>   # out/<ma-tap>/storyboard.jpg: XEM từng khung
npm run approve -- <ma-tap> storyboard
```
Muốn đổi cảnh thì sửa `direction` hay `blocking` rồi chạy lại `direct`. Đừng sửa `shots.tsx`, vì file này do `direct` tự sinh ra.

### 6. Âm thanh và bản cuối

```bash
npm run sfx -- <ma-tap> --dry   # xem dùng clip nào trong library/sfx (0 credit)
npm run sfx -- <ma-tap>
npm run mix -- <ma-tap>         # báo chỗ hiệu ứng, nhạc lấn giọng
npm run master -- <ma-tap>      # out/<ma-tap>/<ma-tap>-final.mp4, -14 LUFS
```
Âm thanh lấy từ `library/sfx/sounds.json`. Clip mới (ghi `prompt` trong `"sound"`) cần `ELEVENLABS_API_KEY` trong `.env` và tốn credit.

## Những điều đã thử và rút ra

- Tranh hỏng thì vẽ lại, đừng vá từng điểm ảnh. Đừng dùng bộ lọc để xóa mắt: tóc đen và mi đen không tách được.
- Khi nói chỉ đầu cử động, thân đứng yên. Tay khớp nối và chân bước đều trông giả, nên tư thế tay là hình vẽ sẵn, đổi ở đầu câu.
- AI vẽ quần áo hay đổi màu giữa các món. `npm run redraw -- ... --pale <hop> --tint "#RRGGBB"` đổi màu mà giữ nguyên nét.
- Nền vẽ ở 1344 px rồi phóng 2,7 lần thì mờ. Vẽ lại cho nét, hoặc vẽ riêng khung rộng, trung, cận.
- Nhìn ảnh tĩnh không đánh giá được chuyển động: phải xem clip chạy.
