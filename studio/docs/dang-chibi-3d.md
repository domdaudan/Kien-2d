# Dạng "môn đăng hộ đối": hai nhân vật chibi cãi nhau trong công viên 3D, khổ dọc

Khổ dọc 1080 x 1920 (TikTok, Shorts). Hai nhân vật chibi do code vẽ (`studio/src/engine/chibi.tsx`), dán lên tấm phẳng đứng
trong một công viên 3D ven hồ (Three.js, `engine-3d/videos/park/scene.ts`), có ánh chiều tối, đèn đường, chuyển sang đêm. 11
góc máy dựng sẵn. Phụ đề vàng viền đen theo từng cụm từ. Mỗi tập là dữ liệu: kịch bản, diễn xuất từng câu, ánh sáng, lịch cắt
cảnh. Không cần viết code.

**Cần:** VoiceStudio, Google Chrome (để vẽ 3D). **Không cần ComfyUI.** Cài: `./cai-dat.sh --khong-ve`.

Có hai nơi chạy lệnh: `studio/` làm kịch bản, giọng, lịch cắt cảnh và âm thanh; `engine-3d/` dựng hình.

```
dự án + cast.ts  →  kịch bản + diễn xuất (duyệt)  →  giọng  →  plan  →  âm thanh  →  cards  →  storyboard 3D (duyệt)  →  render
```

### 1. Tạo dự án và tập

```bash
cd studio
npm run new -- <du-an> <ma-tap> --form drama --style doll --render 3d-cards
```
Lệnh tạo sẵn `projects/<du-an>/cast.ts` với hai nhân vật mẫu `a` (nam) và `b` (nữ), cùng một tập mẫu hai câu.

### 2. Nhân vật: `projects/<du-an>/cast.ts`

Mỗi người nói có một vẻ ngoài, mã trùng `speaker` trong kịch bản:
```ts
export const CAST: Record<string, ChibiLook> = {
  anh: { ...BASE, skin: '#EFC4A0', blush: 0.12, male: true, hair: '#6E513D', hairSheen: '#B8977A', hairStyle: 'quiff',
         top: 'shirt', topColor: '#F5F2EA', topShade: '#DCD6C9', bottom: 'pants', bottomColor: '#3D3F49', feet: 'sneaker', build: 'adult' },
};
```
- `hairStyle`: `quiff`, `downperm`, `mullet`, `flow`, `crop`, `comma`, `twoblock`, `hush`, `wolf`, `bob`, `ccurl`, `lob`, `ponytail`, `bun`, `long`...
- `top`: `shirt`, `tee`, `hoodie`, `cardigan`, `offshoulder`, `baba`, `uniform`, `floral`, `tank`. `bottom`: `pants`, `jeans`, `skirt`, `shorts`, `jogger`.
- `male`, `grown` (người 18-30: đầu nhỏ lại, chân dài), `hairHi` (balayage), `accent`, `inner`. Danh sách đủ ở đầu `chibi.tsx` (`ChibiLook`).

Xem nhanh: dựng một ảnh của tập (bước 6), hoặc `npm run preview` trong `engine-3d/`.

### 3. Kịch bản và diễn xuất: `projects/<du-an>/episodes/<ma-tap>/episode.json`

```json
"voices": {
  "anh": {"design": "male, young adult, low pitch", "seed": 21, "ref": "library/voices/<du-an>-anh"},
  "em":  {"design": "female, young adult, moderate pitch", "seed": 34, "ref": "library/voices/<du-an>-em"}
},
"script": [
  {"beat": "hook", "speaker": "anh", "text": "Anh hỏi lần cuối: em còn qua lại với nó không?"},
  {"beat": "want", "speaker": "em", "text": "Còn. Và em không giấu anh nữa."}
],
"sides": {"left": "anh", "right": "em"},
"acting": [
  {"left": {"face": "furious", "R": "point", "L": "hip"}, "right": {"face": "flustered", "look": -0.6},
   "beats": [{"at": "lần cuối", "right": {"face": "hurt"}}]},
  {"left": {"face": "stunned"}, "right": {"face": "determined", "L": "open"}}
],
"light": [{"line": 0, "light": "dusk"}, {"line": 1, "light": "night"}],
"exit": "right"
```
- **`voices`:** lần đầu chạy `voice`, mỗi giọng được tạo từ `design` (mô tả tiếng Anh) với `seed`, rồi lưu ở `ref`. Từ đó nhân vật nói cùng
  một giọng ở mọi tập. Đổi `seed` để thử giọng khác.
- **`sides`:** ai đứng bên trái, ai bên phải khung hình.
- **`acting`:** đúng một mục cho mỗi câu. Mỗi người có:
  - `face`: `neutral`, `smile`, `happy`, `laugh`, `shy`, `smirk`, `scoff`, `annoyed`, `angry`, `furious`, `determined`, `doubt`, `stunned`, `shock`,
    `flustered`, `worried`, `hurt`, `teary`, `plead`, `sad`, `sob`, `cry`, `gloom`, `sigh`.
  - `R` / `L`: tay bên phải / trái **khung hình**: `rest`, `point`, `open`, `fist`, `hip`, `chest`, `shrug`, `count`.
    Người bên trái chỉ vào người kia bằng `R`, người bên phải chỉ bằng `L`.
  - `look`: hướng mắt, -1 đến 1 (mặc định nhìn người kia).
  - `beats`: đổi nét mặt hoặc tay giữa câu, neo vào một chữ của câu (`"at"`). Giữ tối đa hai lần một câu.
- **`light`:** ánh sáng từ câu nào: `day`, `golden`, `dusk` (chiều tối, đèn đã lên), `night`.
- **`exit`:** người quay lưng bỏ đi sau câu cuối (bỏ trống nếu không ai đi).

```bash
npm run check -- <ma-tap>
npm run approve -- <ma-tap> script      # sau khi người duyệt đồng ý
```

### 4. Giọng và lịch cắt cảnh

```bash
npm run voice -- <ma-tap>     # ĐỌC dòng "heard" và nghe lại; chữ nghe nhầm thì sửa câu hoặc thu lại
```
Viết `edit` trong `episode.json`: mỗi mục là một lần cắt sang một góc máy, neo vào chữ được nói:
```json
"edit": [{"shot": "HIGH", "at": "s:0"}, {"shot": "MK", "at": "cuối"}, {"shot": "CL", "at": "Còn"}, {"shot": "XL", "at": "giấu"}]
```
Góc máy có sẵn (K là người bên trái, L là người bên phải): `HIGH` trên cao, `WIDE` toàn cảnh rộng, `TWO` hai người cả chân,
`MK`/`ML` trung cảnh, `OK`/`OL` qua vai, `CK`/`CL` cận mặt, `XK`/`XL` siêu cận mắt. Mốc `at`: một chữ (`"Còn#2"` là lần thứ hai), `"s:4.2"`
(giây), `"+18"` (khung sau lần cắt trước). Nhịp đo trên các video cùng thể loại: khoảng 20-29 lần cắt mỗi phút, mỗi cảnh 1,6-2,1 giây.

```bash
npm run plan -- <ma-tap>      # timeline.json, và báo cảnh nào giữ quá lâu
```

### 5. Âm thanh

Trong `"sound"` của `episode.json`, mọi clip lấy từ `library/sfx/sounds.json` (0 credit):
```json
"sound": {"music": {"clip": "music_dark"}, "events": [["s:0", "campus_day", 0.1], ["giấu", "heartbeat", 0.4]],
          "levels": {"sfx_lu": -13.0, "music_lu": -14.0}}
```
```bash
npm run sfx -- <ma-tap> --dry && npm run sfx -- <ma-tap>
npm run mix -- <ma-tap>
npm run cards -- <ma-tap>     # lines.json (câu nào nói lúc nào) và audio/mix.wav (giọng + hiệu ứng + nhạc, -14 LUFS)
```

### 6. Storyboard và bản cuối (trong `engine-3d/`)

```bash
cd ../engine-3d
npm run stills -- <ma-tap>             # một ảnh giữa mỗi cảnh: studio/out/<ma-tap>/storyboard3d.jpg, XEM từng khung
npm run stills -- <ma-tap> 300,1500    # vài khung bất kỳ, để soát một chỗ
npm run render -- <ma-tap>             # studio/out/<ma-tap>/<ma-tap>-3d.mp4 (có tiếng)
npm run render -- <ma-tap> --frames=0-299 --scale=0.5   # dựng thử 10 giây, nhỏ
```
Sửa diễn xuất hay ánh sáng: đổi `acting`, `light` rồi dựng lại ảnh. Sửa lời: chạy lại từ `voice`. Đổi lịch cắt cảnh: sửa
`edit`, rồi chạy `plan` và `cards`.

## Ghi chú

- Mỗi câu một nét mặt và một tư thế tay, đổi tối đa hai lần mỗi câu. Không nhún nhảy, không bước. Diễn nhẹ trông thật hơn diễn nhiều.
- Siêu cận (`XK`, `XL`) vẽ thẳng rig chibi lên khung để mắt nét. Dùng cho một hai khoảnh khắc mạnh nhất.
- Công viên là cảnh dùng chung. Muốn cảnh khác thì viết một `scene.ts` mới theo mẫu `engine-3d/videos/park/scene.ts`.
- Engine 3D ghim phiên bản (Remotion 4.0.250, three 0.169.0, React Three Fiber 9.8.2). Đừng nâng cấp riêng lẻ.
