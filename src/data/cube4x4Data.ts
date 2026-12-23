import { Algorithm4x4, Method4x4Guide } from '../types/cube4x4';

export const METHODS_4X4: Method4x4Guide[] = [
  {
    id: 'reduction',
    name: 'Reduction Method (Thu gọn về 3×3)',
    subtitle: 'Phương pháp chuẩn cơ bản nhất để làm quen với Rubik 4×4',
    level: 'Cơ bản',
    avgMoves: '~150 – 180 bước',
    targetTime: '1:30 – 3:00 phút',
    summary:
      'Reduction (thu gọn) giải toàn bộ 6 khối tâm 2×2 trước, sau đó ghép 24 mảnh cạnh thành 12 cặp cạnh giống 3×3, rồi giải như Rubik 3×3 bình thường và xử lý lỗi Parity (nếu xuất hiện).',
    pros: [
      'Cực kỳ dễ hiểu, dễ nhớ công thức cho người mới chơi 4×4',
      'Không cần nhớ vị trí màu phức tạp ở các bước ghép cạnh đầu',
      'Tận dụng tối đa kiến thức CFOP / Cơ bản của Rubik 3×3',
    ],
    cons: [
      'Phải xoay cả khối (cube rotations) nhiều để tìm cặp cạnh và mảnh Cross',
      'Khó nhìn trước (Lookahead) giữa bước ghép cạnh và bước Cross 3×3',
      'Chậm hơn Yau và Hoya ở mức Speedcubing dưới 50 giây',
    ],
    steps: [
      {
        title: 'Bước 1: Giải 2 tâm đối diện (Trắng & Vàng)',
        goal: 'Ghép 4 mảnh tâm Trắng thành khối 2×2 ở mặt D/U, sau đó ghép khối tâm Vàng đối diện bằng cách tạo từng thanh 1×2.',
        demoAlg: "Rw U2 Rw'",
        mask: 'centers',
        tip: 'Tạo từng thanh 1×2 rồi dùng Rw U2 Rw\' để đưa thanh thứ 2 lên mặt đối diện mà không làm hỏng tâm đầu tiên.',
      },
      {
        title: 'Bước 2: Giải 4 tâm còn lại (theo đúng thứ tự màu)',
        goal: 'Hoàn thành 4 khối tâm 2×2 ở các mặt bên. Ghi nhớ thứ tự màu chuẩn (Trắng ở trên → Xanh lá trước, Đỏ phải, Xanh dương sau, Cam trái).',
        demoAlg: "Rw U Rw' U Rw U2 Rw'",
        mask: 'centers',
        tip: 'Đặt 2 tâm đã giải ở trái (L) và phải (R) để tự do dùng Rw và U khi giải 4 tâm còn lại. Với 2 tâm cuối, dùng kỹ thuật hoán đổi tâm L2C.',
      },
      {
        title: 'Bước 3: Ghép 12 cặp cạnh (Edge Pairing)',
        goal: 'Ghép từng đôi mảnh cạnh có cùng 2 màu lại thành 12 thanh cạnh hoàn chỉnh bằng kỹ thuật Slice – Flip – Slice.',
        demoAlg: "Uw' R U R' F R' F' R Uw",
        mask: 'edges',
        tip: 'Đặt 2 mảnh cạnh cần ghép cùng hàng ngang trước mặt (FL và FR), đẩy Uw\' để ghép, dùng công thức lật cạnh R U R\' F R\' F\' R để thay bằng cạnh chưa ghép, rồi trả Uw.',
      },
      {
        title: 'Bước 4: Giải như 3×3 & Xử lý OLL / PLL Parity',
        goal: 'Giải Cross → F2L → OLL → PLL bằng các lớp ngoài (U, R, F, D, L, B). Nếu gặp 1 cạnh bị lật ngược (OLL Parity) hoặc 2 cạnh hoán đổi (PLL Parity), áp dụng công thức Parity.',
        demoAlg: '2R2 U2 2R2 Uw2 2R2 2U2',
        mask: 'pll-parity',
        tip: 'Trên 4×4 có 50% xác suất gặp OLL Parity và 50% gặp PLL Parity. Hãy thuộc lòng công thức OLL Parity Lucas và PLL Parity cạnh đối diện!',
      },
    ],
  },
  {
    id: 'yau',
    name: 'Yau Method (Chuẩn Speedcubing)',
    subtitle: 'Phương pháp thống trị kỷ lục thế giới 4×4 của Robert Yau',
    level: 'Nâng cao',
    avgMoves: '~130 – 155 bước',
    targetTime: 'Dưới 40 giây (Sub-40)',
    summary:
      'Yau cải tiến Reduction bằng cách ghép sớm 3 cạnh Cross ngay sau khi xong 2 tâm đầu tiên. Nhờ vậy, sau khi ghép xong các cạnh còn lại bằng kỹ thuật 3-2-3, bạn đã có sẵn Cross và chuyển thẳng vào F2L không cần dừng tìm cạnh.',
    pros: [
      'Chuyển tiếp cực mượt từ Edge Pairing sang F2L vì Cross đã hoàn thành sẵn',
      'Lookahead vượt trội: các cạnh chưa ghép chỉ nằm ở lớp trên (U) và 4 khe bên',
      'Ít xoay khối hơn Reduction, tối ưu cho tốc độ TPS cao',
    ],
    cons: [
      'Bước giải 4 tâm cuối (Last 4 Centers) bị hạn chế vì phải bảo toàn 3 cạnh Cross ở mặt L',
      'Đòi hỏi thực hành kỹ thuật ghép cạnh 3-2-3 thành thạo',
    ],
    steps: [
      {
        title: 'Bước 1: Giải 2 tâm đối diện (Tâm Cross & Tâm đối)',
        goal: 'Giải nhanh 2 khối tâm đối diện (thường là Trắng và Vàng) giống Reduction.',
        demoAlg: "Rw U2 Rw'",
        mask: 'centers',
        tip: 'Trong thời gian inspection 15 giây, hãy cố gắng nhìn trước toàn bộ tâm đầu tiên (và lý tưởng là cả thanh đầu của tâm thứ 2).',
      },
      {
        title: 'Bước 2: Ghép 3 cạnh Cross & đặt vào mặt Trái (L)',
        goal: 'Ghép 3 trong 4 cặp cạnh thuộc mặt Cross (ví dụ 3 cạnh có màu Trắng) và đặt chúng đúng vị trí tương đối xung quanh tâm Trắng ở mặt L.',
        demoAlg: "Rw U Rw' F R' F' R",
        mask: 'edges',
        tip: 'Chừa lại 1 khe trống ở cạnh Cross (thường ở vị trí LF hoặc LU) để làm khe thông thoáng giúp xoay Rw tự do ở bước sau.',
      },
      {
        title: 'Bước 3: Giải 4 tâm cuối (Half-Centers)',
        goal: 'Hoàn thành 4 khối tâm còn lại chỉ bằng các bước Rw, 2R, U và r — tuyệt đối không làm hỏng 3 cạnh Cross đang nằm ở mặt L.',
        demoAlg: "Rw U Rw' U' Rw U2 Rw'",
        mask: 'centers',
        tip: 'Áp dụng kỹ thuật Half-Centers: tạo 2 thanh tâm cùng lúc trước khi ghép thành khối 2×2 để giảm số lần xoay Rw.',
      },
      {
        title: 'Bước 4: Hoàn thành cạnh Cross thứ 4 & Ghép cạnh 3-2-3',
        goal: 'Ghép cạnh Cross cuối cùng rồi đặt Cross xuống mặt D. Sau đó dùng kỹ thuật 3-2-3 Edge Pairing để ghép 8 cặp cạnh còn lại chỉ trong 3 lượt trượt Uw.',
        demoAlg: "Uw' R U' R' U R' F R F' Uw",
        mask: 'edges',
        tip: 'Đặt Cross ở mặt D: trượt Uw\' → đưa 3 cạnh khớp vào mặt trên → trả Uw để ghép xong 3 cặp cùng lúc! Lặp lại với 2 cặp rồi 3 cặp cuối.',
      },
      {
        title: 'Bước 5: Giai đoạn 3×3 (F2L → OLL → PLL + Parity)',
        goal: 'Bắt đầu ngay F2L vì Cross đã hoàn chỉnh. Xử lý OLL Parity và PLL Parity nếu có.',
        demoAlg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
        mask: 'oll-parity',
        tip: 'Khi nhận thấy OLL Parity (số cạnh lật lẻ ở mặt U), thực hiện ngay trước khi làm OLL 3×3 để tiết kiệm lượt nhận diện.',
      },
    ],
  },
  {
    id: 'hoya',
    name: 'Hoya Method (Giải 4 tâm trước Cross)',
    subtitle: 'Phương pháp trực quan mạnh mẽ của Jong-Ho Jeong',
    level: 'Nâng cao',
    avgMoves: '~135 – 160 bước',
    targetTime: 'Dưới 45 giây (Sub-45)',
    summary:
      'Hoya giải 4 tâm trước (tâm D và 3 tâm bên, chừa lại 2 tâm kề nhau F và U), sau đó ghép cả 4 cạnh Cross trước khi hoàn thành 2 tâm cuối cùng. Cách làm này mang lại cảm giác xoay cực kỳ thuận tay và dễ kiểm soát tâm.',
    pros: [
      'Không bị gò bó khi giải 4 tâm đầu tiên như bước Half-Centers của Yau',
      'Hoàn thành cả 4 cạnh Cross cùng lúc một cách rất trực quan',
      'Chuyển vào 3-2-3 Edge Pairing và F2L tương tự Yau',
    ],
    cons: [
      'Bước ghép 4 cạnh Cross cần xoay mặt F và B hoặc đổi góc cầm khá linh hoạt',
      'Ít tài liệu tối ưu chuyên sâu hơn Yau một chút',
    ],
    steps: [
      {
        title: 'Bước 1: Giải 4 tâm đầu (Chừa 2 tâm F và U)',
        goal: 'Giải tâm đáy (D), tâm trái (L), tâm sau (B) và tâm phải (R). Để trống 2 tâm kề nhau là Mặt trước (F) và Mặt trên (U).',
        demoAlg: "Rw U2 Rw'",
        mask: 'centers',
        tip: 'Vì 2 tâm F và U vẫn còn trống, bạn có thể đẩy các mảnh cạnh Cross lên xuống qua khe F/U cực kỳ dễ dàng.',
      },
      {
        title: 'Bước 2: Ghép 4 cạnh Cross vào mặt đáy (D)',
        goal: 'Ghép từng cặp cạnh Cross ở mặt trước (F) và đưa xuống đúng vị trí trên mặt D bằng các lượt trượt Uw/Dw.',
        demoAlg: "Uw' R U' R' Uw",
        mask: 'edges',
        tip: 'Luôn kiểm tra màu tâm bên (L, B, R) để đặt đúng thứ tự 4 cạnh Cross ngay từ đầu, tránh phải sửa sau.',
      },
      {
        title: 'Bước 3: Hoàn thành 2 tâm cuối (F và U)',
        goal: 'Giải nốt 2 tâm kề nhau F và U mà không làm xê dịch 4 cạnh Cross đã hoàn chỉnh ở mặt đáy D.',
        demoAlg: "Rw U Rw' U Rw U2 Rw'",
        mask: 'centers',
        tip: 'Chỉ sử dụng Rw, Lw, U và trả lại Rw\'/Lw\' ngay sau khi chèn thanh tâm để bảo toàn hoàn toàn 4 cạnh Cross ở tầng D.',
      },
      {
        title: 'Bước 4: Ghép 8 cạnh còn lại (3-2-3) & Giải 3×3',
        goal: 'Dùng kỹ thuật 3-2-3 Edge Pairing giống Yau cho 8 cặp cạnh cuối, sau đó giải F2L, OLL, PLL và xử lý Parity.',
        demoAlg: '2R2 U2 2R2 Uw2 2R2 2U2',
        mask: 'pll-parity',
        tip: 'Khi chỉ còn 2 cặp cạnh cuối (L2E), dùng Slice – Flip – Slice để tránh làm hỏng 6 cặp cạnh đã ghép.',
      },
    ],
  },
];

export const ALGORITHMS_4X4: Algorithm4x4[] = [
  // ==================== CENTERS ====================
  {
    id: 'l2c-bar-insert',
    name: 'Chèn thanh tâm 1×2 (Center Bar Insert)',
    category: 'Centers',
    difficulty: 'Cơ bản',
    alg: "Rw U2 Rw'",
    alternatives: ["Lw' U2 Lw"],
    mask: 'centers',
    recognition: 'Thanh tâm 1×2 ở mặt trước (F) cần đưa lên mặt trên (U) mà không phá tâm đối diện.',
    fingertricks: 'Xoay Rw bằng cổ tay phải, U2 bằng hai ngón trỏ + giữa tay phải (double flick), trả Rw\'.',
    description:
      'Kỹ thuật nền tảng nhất khi giải 2 tâm đối diện và 4 tâm bên: luôn đưa thanh lên rồi xoay U2 (hoặc U/U\') để bảo toàn các thanh đã ghép trước khi trả lớp rộng về.',
  },
  {
    id: 'l2c-swap-sune',
    name: 'Hoán đổi tâm cuối L2C (1-1 Center Swap)',
    category: 'Centers',
    difficulty: 'Cơ bản',
    alg: "Rw U Rw' U Rw U2 Rw'",
    alternatives: ["Rw U' Rw' U' Rw U2 Rw'"],
    mask: 'centers',
    recognition: 'Hai tâm cuối (U và F) chỉ còn lệch nhau đúng 1 viên tâm (mỗi mặt đã có 3 viên đúng).',
    fingertricks: 'Thực hiện giống hệt công thức Sune 3×3 nhưng thay mọi bước R thành Rw.',
    description:
      'Công thức Last 2 Centers (L2C) dễ nhớ nhất: xếp viên tâm cần đổi ở mặt U vào góc sau-phải (hoặc trước-phải tùy hướng) và viên ở mặt F tương ứng, thực hiện Wide Sune để hoàn thành cả 2 tâm cuối cùng.',
  },
  {
    id: 'l2c-commutator',
    name: 'Commutator hoán đổi tâm chính xác (Niklas 4×4)',
    category: 'Centers',
    difficulty: 'Nâng cao',
    alg: "2R U 2L' U' 2R' U 2L U'",
    alternatives: ["Rw U' Lw' U Rw' U' Lw U"],
    mask: 'centers',
    recognition: 'Cần đổi chính xác 1 mảnh tâm giữa 2 mặt kề nhau mà giữ nguyên hoàn toàn các mảnh cạnh và tâm khác.',
    fingertricks: 'Dùng ngón áp út / trỏ đẩy lát trong 2R và 2L\' nhịp nhàng kết hợp U/U\' bằng hai ngón trỏ.',
    description:
      'Commutator [2R, U 2L\' U\'] là công cụ chuẩn mực để sửa 1 viên tâm bị lệch trong các tình huống đặc biệt hoặc khi học giải mù (4BLD).',
  },

  // ==================== EDGE PAIRING ====================
  {
    id: 'edge-flip-basic',
    name: 'Lật cặp cạnh trước-phải (Edge Flipping Alg)',
    category: 'Edge Pairing',
    difficulty: 'Cơ bản',
    alg: "R U R' F R' F' R",
    alternatives: ["R' F R F' R U' R'"],
    mask: 'edges',
    recognition: 'Hai mảnh cạnh cần ghép đang nằm ở cùng hàng ngang (trước-trái và trước-phải) nhưng bị cùng tầng thay vì chéo nhau.',
    fingertricks: 'R U R\' bằng tay phải, đẩy F bằng ngón trỏ phải, R\' F\' bằng ngón cái phải, kết thúc R.',
    description:
      'Công thức lật tại chỗ cặp cạnh ở vị trí FR (Front-Right) mà không làm xáo trộn 6 tâm 2×2. Là thành phần cốt lõi trong kỹ thuật Slice – Flip – Slice.',
  },
  {
    id: 'edge-pairing-sfs',
    name: 'Ghép 2 cạnh cuối (Last 2 Edges — L2E)',
    category: 'Edge Pairing',
    difficulty: 'Cơ bản',
    alg: "Uw' R U R' F R' F' R Uw",
    alternatives: ["Dw R U R' F R' F' R Dw'"],
    mask: 'edges',
    recognition: 'Chỉ còn đúng 2 cặp cạnh chưa ghép, đặt ở FL và FR sao cho 2 mảnh cùng màu nằm trên cùng một hàng ngang.',
    fingertricks: 'Trượt Uw\' bằng ngón trỏ trái, thực hiện mượt R U R\' F R\' F\' R, rồi trả Uw bằng ngón trỏ phải.',
    description:
      'Công thức kinh điển nhất của bước Last 2 Edges (L2E): trượt lớp Uw\' để tách-ghép, lật cạnh ở FR rồi trả Uw để đồng thời hoàn thành cả 2 cặp cạnh cuối cùng.',
  },
  {
    id: 'edge-pairing-l2e-left',
    name: 'Ghép 2 cạnh cuối tay trái (L2E Mirror)',
    category: 'Edge Pairing',
    difficulty: 'Trung cấp',
    alg: "Uw L' U' L F' L F L' Uw'",
    alternatives: ["Dw' L' U' L F' L F L' Dw"],
    mask: 'edges',
    recognition: 'Tình huống L2E đối xứng bên trái hoặc khi cặp cạnh cần lật nằm sẵn ở khe FL.',
    fingertricks: 'Trượt Uw bằng ngón trỏ phải, lật cạnh tay trái L\' U\' L F\' L F L\', trả Uw\' bằng ngón trỏ trái.',
    description:
      'Phiên bản đối xứng (mirror) của công thức L2E giúp bạn không cần đổi hướng cầm cube (không cần y2) khi ghép 2 cặp cạnh cuối.',
  },
  {
    id: 'edge-pairing-323-demo',
    name: 'Minh họa chuỗi ghép cạnh 3-2-3 (Yau/Hoya)',
    category: 'Edge Pairing',
    difficulty: 'Nâng cao',
    alg: "Uw' R U' R' U R' F R F' Uw",
    alternatives: ["Uw' R U R' U' F' U F Uw"],
    mask: 'edges',
    recognition: 'Cross đã hoàn thành ở mặt D, trượt Uw\' để bắt đầu ghép liên hoàn 3 cặp cạnh ở 4 khe bên.',
    fingertricks: 'Trượt Uw\' bằng ngón trỏ trái, chèn cạnh bằng cụm R U\' R\' và Sledgehammer ngược R\' F R F\', rồi trả Uw.',
    description:
      'Kỹ thuật 3-2-3 cho phép ghép 3 cặp cạnh trong một lần trượt Uw\' → chèn 3 mảnh → trả Uw, giúp giảm mạnh số lần trượt lát giữa và tăng tốc độ Lookahead.',
  },

  // ==================== OLL PARITY ====================
  {
    id: 'oll-parity-lucas',
    name: 'OLL Parity chuẩn Speedcubing (Lucas Parity)',
    category: 'OLL Parity',
    difficulty: 'Trung cấp',
    alg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
    alternatives: [
      "Rw U2 Rw' U2 Rw U2 Rw U2 Lw' U2 Rw U2 Rw' U2 x' U2 Rw2",
    ],
    mask: 'oll-parity',
    recognition: 'Mặt trên (U) có số cạnh vàng bị lật là số LẺ (1 cạnh hoặc 3 cạnh). Đặt cặp cạnh cần lật ở mặt trước-trên (UF).',
    fingertricks: 'Giữ nhịp U2 double-flick tay phải xuyên suốt; xoay x mượt ngay sau Rw U2 đầu tiên; dùng tay trái cho Lw U2.',
    description:
      'Công thức OLL Parity phổ biến nhất thế giới (Lucas Parity) nhờ chỉ dùng các bước Rw, Lw và U2 siêu nhanh, cho phép đạt tốc độ dưới 2 giây khi thuần thục.',
  },
  {
    id: 'oll-parity-inner-slice',
    name: 'OLL Parity thuần lát trong (Pure 2R/2L)',
    category: 'OLL Parity',
    difficulty: 'Trung cấp',
    alg: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
    alternatives: [
      "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2",
    ],
    mask: 'oll-parity',
    recognition: 'Chỉ còn duy nhất 1 cặp cạnh ở mặt trước-trên (UF) bị lật ngược, toàn bộ các góc và cạnh khác đều giữ nguyên vị trí.',
    fingertricks: 'Chú ý các bước B2 và F2 ở đầu/cuối; nên cầm chắc 2 lớp ngoài khi xoay lát trong 2R, 2L.',
    description:
      'Biến thể OLL Parity cổ điển (Pure Flip): lật đúng duy nhất cặp cạnh UF mà không làm xáo trộn vị trí bất kỳ góc hay cạnh nào khác (rất hữu ích khi muốn bảo toàn OLL/PLL).',
  },

  // ==================== PLL PARITY ====================
  {
    id: 'pll-parity-opposite',
    name: 'PLL Parity — Hoán đổi 2 cạnh đối diện (Opposite)',
    category: 'PLL Parity',
    difficulty: 'Cơ bản',
    alg: '2R2 U2 2R2 Uw2 2R2 2U2',
    alternatives: [
      '2R2 U2 2R2 Uw2 2R2 Uw2 U2',
      '2R2 U2 2R2 Uw2 2R2 Uw2',
    ],
    mask: 'pll-parity',
    recognition: 'Hai cặp cạnh đối diện nhau ở mặt U (UF và UB) bị tráo đổi vị trí, trong khi các góc và 2 cạnh còn lại đều đúng.',
    fingertricks: 'Đẩy 2R2 bằng cổ tay kết hợp ngón áp út, U2 và Uw2 bằng double-flick liên tiếp cực nhanh (có thể dưới 0.8 giây).',
    description:
      'Công thức PLL Parity quan trọng nhất và ngắn nhất trên 4×4 (chỉ 6 bước). Mọi trường hợp PLL Parity khác đều có thể quy về công thức này.',
  },
  {
    id: 'pll-parity-adjacent',
    name: 'PLL Parity — Hoán đổi 2 cạnh kề nhau (Adjacent)',
    category: 'PLL Parity',
    difficulty: 'Trung cấp',
    alg: "R' U R U' 2R2 U2 2R2 Uw2 2R2 2U2 U R' U' R",
    alternatives: [
      "R U R' U' 2R2 U2 2R2 Uw2 2R2 2U2 U R U' R'",
    ],
    mask: 'pll-parity',
    recognition: 'Hai cặp cạnh kề nhau ở tầng U (UF và UR) bị đổi chỗ cho nhau, 4 góc và 2 cạnh còn lại đã đúng.',
    fingertricks: 'Setup nhanh R\' U R U\' để đưa 2 cạnh kề thành đối diện, thực hiện PLL Parity cơ bản rồi trả setup U R\' U\' R.',
    description:
      'Áp dụng setup 4 bước (conjugate) kết hợp với PLL Parity cạnh đối diện để hoán đổi trực tiếp 2 cạnh kề nhau mà không phải làm thêm 1 bước PLL 3×3.',
  },
  {
    id: 'pll-parity-diag-corners',
    name: 'PLL Parity — Hoán đổi 2 góc chéo (Diagonal Corners)',
    category: 'PLL Parity',
    difficulty: 'Nâng cao',
    alg: "F R U' R' U' R U R' F' R U R' U' R' F R F' U2 R' U R U' 2R2 U2 2R2 Uw2 2R2 2U2 U R' U' R U2",
    alternatives: [
      "F R U' R' U' R U R' F' R U R' U' R' F R F' y2 R' U R U' 2R2 U2 2R2 Uw2 2R2 2U2 U R' U' R",
    ],
    mask: 'pll-parity',
    recognition: 'Chỉ đúng 2 góc chéo nhau trên mặt U (UFR và UBL) bị đổi chỗ, toàn bộ 4 cặp cạnh đều đã đúng vị trí — tình huống không tồn tại trên 3×3.',
    fingertricks: 'Thực hiện Y-Perm quen thuộc của 3×3, xoay U2 rồi nối liền vào công thức PLL Parity cạnh kề và kết thúc bằng U2.',
    description:
      'Trên 4×4, hoán đổi đúng 2 góc chéo là một dạng PLL Parity thuần túy. Kết hợp Y-Perm với PLL Parity cạnh kề giúp đổi chính xác 2 góc chéo mà không ảnh hưởng các mảnh khác.',
  },

  // ==================== YAU / HOYA ====================
  {
    id: 'yau-l4c-preserve-cross',
    name: 'Yau — Xử lý tâm cuối giữ nguyên 3 cạnh Cross',
    category: 'Yau / Hoya',
    difficulty: 'Nâng cao',
    alg: "Rw U Rw' U' Rw U2 Rw'",
    alternatives: ["Rw U' Rw' U Rw U2 Rw'"],
    mask: 'centers',
    recognition: 'Đang ở bước giải 4 tâm cuối (Last 4 Centers) của Yau với 3 cạnh Cross đã khóa an toàn ở mặt trái (L).',
    fingertricks: 'Chỉ xoay Rw và U bằng tay phải, giữ cố định hoàn toàn mặt L bằng tay trái để không làm lệch 3 cạnh Cross.',
    description:
      'Kỹ thuật ghép và hoàn thiện tâm cuối của Yau chỉ dùng nhóm bước <Rw, U>, đảm bảo 3 cạnh Cross ở mặt L tuyệt đối nguyên vẹn.',
  },
  {
    id: 'hoya-cross-edge-insert',
    name: 'Hoya — Ghép & chèn cạnh Cross vào mặt đáy',
    category: 'Yau / Hoya',
    difficulty: 'Trung cấp',
    alg: "Uw' R U' R' Uw",
    alternatives: ["Dw R' U R Dw'"],
    mask: 'edges',
    recognition: 'Hai mảnh của 1 cạnh Cross nằm ở khe trước (FL và FR) trong giai đoạn ghép 4 cạnh Cross của phương pháp Hoya.',
    fingertricks: 'Trượt Uw\' gọn bằng ngón trỏ trái, đẩy R U\' R\' để rút cặp cạnh vừa ghép lên tầng U, sau đó trả Uw về đúng vị trí 4 tâm.',
    description:
      'Thao tác ghép nhanh một cặp cạnh Cross trong Hoya rồi trả lại lát Uw ngay lập tức để bảo toàn 4 khối tâm đã giải trước đó.',
  },
];
