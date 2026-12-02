# Kien-2d: xưởng làm phim hoạt hình 2D tiếng Việt trên máy của bạn

Repo này là quy trình để tự làm video hoạt hình theo hai dạng. Mọi bước chạy trên máy: vẽ bằng ComfyUI, lồng tiếng bằng
VoiceStudio, dựng hình bằng code (Remotion). Không cần trả phí theo lượt dùng.

| Dạng | Trông thế nào | Vẽ bằng | Hướng dẫn |
|---|---|---|---|
| **Đi phố** | Khổ ngang, kiểu webtoon. Nhân vật vẽ bằng AI, nói, đổi nét mặt, đi ngang phố, đi về phía máy quay, ngồi quán. Phối cảnh phố Việt Nam có biển hiệu tiếng Việt | ComfyUI (AI vẽ nhân vật và phối cảnh) + code cho cử động | [`studio/docs/dang-doi-thuong.md`](studio/docs/dang-doi-thuong.md) |
| **Môn đăng hộ đối** | Khổ dọc (TikTok, Shorts). Hai nhân vật chibi cãi nhau trong công viên 3D lúc chiều tối rồi sang đêm, phụ đề vàng | Toàn bộ bằng code: rig chibi và cảnh 3D (Three.js). Không cần ComfyUI | [`studio/docs/dang-chibi-3d.md`](studio/docs/dang-chibi-3d.md) |

Với cả hai dạng, mỗi tập là một file dữ liệu `episode.json`: kịch bản, ai nói, nét mặt, cách quay. Làm tập mới không cần viết code.

## Cần gì

- macOS trên chip Apple (đã thử trên M-series), hoặc Linux. RAM nên từ 16 GB.
- Ổ đĩa trống: khoảng 5 GB cho dạng chibi 3D, khoảng 15 GB nếu làm cả dạng đi phố (ComfyUI và model vẽ).
- Phải cài trước: [git](https://git-scm.com), [Node.js 20+](https://nodejs.org), [ffmpeg](https://ffmpeg.org) (`brew install ffmpeg`),
  [uv](https://docs.astral.sh/uv/) (`curl -LsSf https://astral.sh/uv/install.sh | sh`). Dạng chibi 3D cần thêm [Google Chrome](https://www.google.com/chrome).

## Cài đặt

```bash
git clone --recursive https://github.com/domdaudan/Kien-2d.git
cd Kien-2d
./cai-dat.sh               # cài đủ cho cả hai dạng (có ComfyUI và model vẽ, khoảng 10 GB)
./cai-dat.sh --khong-ve    # chỉ làm dạng chibi 3D: bỏ qua ComfyUI
```
Dạng **đi phố cần ComfyUI** để vẽ nhân vật và phối cảnh, nên khi làm dạng này đừng dùng `--khong-ve`. Script cài VoiceStudio
(submodule), thư viện Node, hai môi trường Python, rồi tải model giọng và nhận chữ. Cuối cùng nó chạy `npm run doctor` để kiểm
tra. Cài lỡ dở thì chạy lại: cái gì đã có sẽ được bỏ qua.

## Nhờ Claude cài và làm cùng

Trên máy mới, mở Claude Code ở một thư mục trống rồi dán đoạn này:

```text
Cài xưởng phim hoạt hình Kien-2d (https://github.com/domdaudan/Kien-2d) trên máy này, rồi cùng tôi làm tập đầu tiên.

1. Kiểm tra máy có git, Node.js 20+, ffmpeg, uv và Google Chrome. Thiếu cái nào thì báo tôi và hỏi trước khi cài
   (macOS dùng Homebrew).
2. Clone: git clone --recursive https://github.com/domdaudan/Kien-2d.git, rồi vào thư mục Kien-2d.
3. Hỏi tôi làm dạng nào:
   - "đi phố": khổ ngang, AI vẽ nhân vật và phối cảnh, cần ComfyUI, khoảng 15 GB. Cài bằng ./cai-dat.sh
   - "chibi 3D": khổ dọc, toàn bộ bằng code, khoảng 5 GB. Cài bằng ./cai-dat.sh --khong-ve
   Cài mất khá lâu: chạy nền và báo tôi tiến độ. Nếu lỗi, đọc log, tìm nguyên nhân, sửa rồi chạy lại
   (phần đã cài sẽ được bỏ qua).
4. Trong studio/, chạy npm run doctor cho tới khi không còn lỗi. Dòng "note" thì không sao.
5. Đọc AGENTS.md và hướng dẫn của dạng đã chọn trong studio/docs/, rồi hỏi ý tưởng cho tập đầu tiên. Làm theo
   AGENTS.md: dừng chờ tôi duyệt kịch bản, storyboard và bản cuối, không duyệt thay tôi.

Trả lời bằng tiếng Việt. Không ghi key hay file .env thay tôi.
```
Lần sau thì mở Claude Code ngay trong thư mục `Kien-2d`: trợ lý tự đọc `CLAUDE.md` và `AGENTS.md`, nên chỉ cần nói ý tưởng.

## Bắt đầu nhanh

```bash
cd studio
# dạng đi phố
npm run new -- pho-cua-toi tap-1 --form slice-of-life --style webtoon --render puppet
# dạng chibi 3D
npm run new -- kenh-cua-toi tap-1 --form drama --style doll --render 3d-cards
```
Rồi làm theo hướng dẫn của dạng đó. Mọi lệnh `npm run ...` chạy trong `studio/`, trừ bước dựng hình 3D chạy trong `engine-3d/`.

**Làm cùng trợ lý AI:** mở thư mục repo trong Claude Code (hoặc OpenCode, Codex) rồi nói ý tưởng, ví dụ "làm một tập chibi 3D:
hai chị em cãi nhau vì...". Trợ lý đọc `AGENTS.md` và đi theo quy trình. Ba chỗ nó dừng lại chờ bạn duyệt là kịch bản,
storyboard và bản cuối.

## Trong repo có gì

| Đường dẫn | Là gì |
|---|---|
| `studio/` | Studio 2D: kịch bản, giọng, lịch cắt cảnh, âm thanh, vẽ bằng ComfyUI, dựng dạng đi phố (Remotion). `scripts/` là các lệnh, `docs/` là hướng dẫn |
| `engine-3d/` | Engine 3D cho dạng chibi: công viên 3D, góc máy, ánh sáng, dán nhân vật lên tấm, phụ đề. Đọc dữ liệu tập từ `projects/` |
| `projects/` | Dự án của bạn (lệnh `npm run new` tạo ra). Repo để trống |
| `library/` | Dùng chung: thư viện âm thanh `sfx/` (clip có sẵn, 0 credit), font Be Vietnam Pro, giọng của nhân vật (tạo ra khi lồng tiếng) |
| `VoiceStudio/` | [VoiceStudio](https://github.com/debpalash/VoiceStudio) (submodule): giọng đọc tiếng Việt trên máy, kèm đánh dấu giọng tổng hợp |
| `tools/` | ComfyUI và model vẽ (do `cai-dat.sh` tải về, không nằm trong git) |
| `AGENTS.md` | Quy trình và luật cho trợ lý AI |

## Giấy phép

Code trong repo theo giấy phép [MIT](LICENSE). Những phần do repo tải về giữ giấy phép riêng của chúng:

- **Remotion** (dựng video) miễn phí cho cá nhân và công ty tối đa 3 người. Công ty lớn hơn cần mua giấy phép: https://remotion.dev/license
- **VoiceStudio** theo AGPL-3.0. Model OmniVoice theo Apache-2.0. faster-whisper theo MIT.
- **ComfyUI** theo GPL-3.0. Model vẽ animagine-xl-4.0 theo CreativeML Open RAIL++-M; ControlNet Union SDXL của xinsir theo Apache-2.0.
- **Be Vietnam Pro** theo SIL Open Font License (`library/fonts/OFL-BeVietnamPro.txt`).
- Clip âm thanh trong `library/sfx/` được tạo bằng ElevenLabs Sound Effects.
- Nguồn gốc một phần code: [`studio/THIRD_PARTY_LICENSES.md`](studio/THIRD_PARTY_LICENSES.md), [`engine-3d/LICENSE`](engine-3d/LICENSE).

Khi đăng video: đừng mượn giọng người thật khi chưa được đồng ý, chỉ kể chuyện và dùng nhân vật của riêng bạn, và ghi rõ
video có dùng AI nếu nền tảng yêu cầu.
