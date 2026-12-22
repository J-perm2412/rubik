import { MaskMode } from '../types/cube';

export interface MethodStepGuide {
  title: string;
  goal: string;
  demoAlg: string;
  mask: MaskMode;
  tip: string;
}

export interface MethodGuide {
  id: 'beginner' | 'cfop' | 'roux' | 'zz';
  name: string;
  subtitle: string;
  level: string;
  avgMoves: string;
  targetTime: string;
  summary: string;
  pros: string[];
  cons: string[];
  steps: MethodStepGuide[];
}

export const SOLVING_METHODS: MethodGuide[] = [
  {
    id: 'beginner',
    name: 'Beginner (Layer-by-Layer)',
    subtitle: 'Giải từng tầng — Dễ học nhất cho người mới',
    level: 'Người mới bắt đầu',
    avgMoves: '80 – 110 bước',
    targetTime: '45s – 2 phút',
    summary:
      'Phương pháp nhập môn kinh điển: giải tuần tự từ mặt đáy lên tầng giữa rồi đến tầng trên cùng. Chỉ cần nhớ khoảng 5–7 công thức ngắn là có thể giải được mọi khối 3x3.',
    pros: [
      'Cực dễ hiểu, gần như không cần ghi nhớ nhiều công thức.',
      'Nền tảng trực tiếp để nâng cấp lên CFOP sau này.',
    ],
    cons: [
      'Số bước giải khá dài, khó xuống dưới 30 giây nếu không nâng cấp.',
    ],
    steps: [
      {
        title: '1. Tạo dấu cộng trắng (White Cross)',
        goal: 'Đưa 4 viên cạnh trắng xuống mặt đáy sao cho màu cạnh trùng với 4 viên tâm xung quanh.',
        demoAlg: "F D' R' D F2",
        mask: 'cross',
        tip: 'Mới tập có thể làm "hoa cúc" (4 cạnh trắng quanh tâm vàng) rồi xoay từng cạnh xuống đáy.',
      },
      {
        title: '2. Hoàn thiện 4 góc tầng 1',
        goal: 'Đưa 4 viên góc trắng vào khe đáy bằng tổ hợp Sexy Move (R U R\' U\').',
        demoAlg: "R U R' U'",
        mask: 'f2l',
        tip: 'Đặt viên góc cần chèn ngay phía trên khe đích, lặp lại R U R\' U\' từ 1 đến 5 lần cho tới khi khớp.',
      },
      {
        title: '3. Giải 4 cạnh tầng 2',
        goal: 'Chèn 4 viên cạnh không chứa màu vàng vào tầng giữa.',
        demoAlg: "U R U' R' U' F' U F",
        mask: 'f2l',
        tip: 'Đưa cạnh lệch sang hướng ngược lại với khe đích rồi nhấc góc lên ghép cặp và đẩy xuống.',
      },
      {
        title: '4. Tạo dấu cộng vàng & Lật mặt vàng',
        goal: 'Dùng F (R U R\' U\') F\' tạo dấu cộng vàng, sau đó dùng Sune để hoàn thiện mặt vàng.',
        demoAlg: "F R U R' U' F'",
        mask: 'oll',
        tip: 'Nhớ 3 hình cơ bản: Chấm (Dot) → Chữ L (đặt góc 9h-12h) → Đường ngang (đặt nằm ngang).',
      },
    ],
  },
  {
    id: 'cfop',
    name: 'CFOP (Fridrich)',
    subtitle: 'Cross → F2L → OLL → PLL — Chuẩn Speedcubing phổ biến nhất',
    level: 'Trung cấp → Chuyên nghiệp',
    avgMoves: '52 – 58 bước',
    targetTime: '5s – 20s',
    summary:
      'Phương pháp được đa số kỷ lục gia thế giới sử dụng. Thay vì giải riêng góc tầng 1 và cạnh tầng 2, CFOP ghép thành 4 cặp F2L cùng lúc, sau đó chỉ mất 2 bước (OLL + PLL) cho tầng cuối.',
    pros: [
      'Tốc độ tay (TPS) cực cao nhờ các công thức thuận ngón (fingertricks).',
      'Lộ trình nâng cấp mượt: 4-Look Last Layer → F2L trực giác → Full PLL → Full OLL.',
    ],
    cons: [
      'Để đạt Full CFOP cần học 78 công thức tầng cuối (57 OLL + 21 PLL).',
    ],
    steps: [
      {
        title: '1. Cross tối ưu (≤ 8 bước)',
        goal: 'Nhìn trước toàn bộ dấu cộng đáy trong 15 giây Inspection và giải trực tiếp ở mặt đáy.',
        demoAlg: "D R' F D2 L'",
        mask: 'cross',
        tip: 'Luôn giải Cross úp xuống mặt D để không mất thời gian lật khối và dễ nhìn trước cặp F2L đầu tiên.',
      },
      {
        title: '2. F2L (First Two Layers)',
        goal: 'Ghép đồng thời 1 góc + 1 cạnh thành 1 cặp rồi chèn vào khe (4 cặp tổng cộng).',
        demoAlg: "U R U' R'",
        mask: 'f2l',
        tip: 'Ưu tiên học F2L bằng trực giác (Intuitive F2L) trước, sau đó mới bổ sung các thế nâng cao (back-slot, keyhole).',
      },
      {
        title: '3. OLL (Orient Last Layer)',
        goal: 'Lật toàn bộ 9 ô mặt vàng chỉ trong 1 công thức (57 case, hoặc 2-Look với 10 case).',
        demoAlg: "R U R' U R U2 R'",
        mask: 'oll',
        tip: 'Học 2-Look OLL trước để xuống dưới 20 giây, rồi học dần Full OLL theo từng nhóm hình.',
      },
      {
        title: '4. PLL (Permute Last Layer)',
        goal: 'Hoán vị tất cả góc và cạnh tầng cuối trong 1 công thức (21 case).',
        demoAlg: "R U R' U' R' F R2 U' R' U' R U R' F'",
        mask: 'pll',
        tip: 'Nhận diện nhanh qua "đèn pha" (headlights — 2 góc cùng màu) và các khối 2x1 (blocks).',
      },
    ],
  },
  {
    id: 'roux',
    name: 'Roux Method',
    subtitle: 'Block-building & M-Slice — Ít bước, ít công thức, cực thông minh',
    level: 'Trung cấp → Chuyên nghiệp',
    avgMoves: '45 – 50 bước',
    targetTime: '6s – 20s',
    summary:
      'Không cần làm Cross hay F2L theo kiểu truyền thống. Roux xây 2 khối 1x2x3 ở bên Trái và Phải, giải 4 góc tầng trên (CMLL), rồi hoàn tất 6 cạnh còn lại cực nhanh chỉ bằng lớp giữa M và mặt U.',
    pros: [
      'Số bước trung bình ít hơn CFOP (~48 bước), hầu như không phải xoay cả khối (rotationless).',
      'Rất ít công thức bắt buộc (chỉ cần 42 CMLL, hoặc 2-Look CMLL với 9 công thức).',
    ],
    cons: [
      'Giai đoạn dựng 2 khối đầu đòi hỏi tư duy trực giác cao và luyện xoay lớp M mượt.',
    ],
    steps: [
      {
        title: '1. First Block (Khối 1x2x3 bên trái)',
        goal: 'Xây trọn khối 1x2x3 ở mặt L (tâm trái + 2 cặp góc-cạnh + cạnh đáy trái).',
        demoAlg: "r U' R' U M' U2 r'",
        mask: 'f2l',
        tip: 'Tận dụng tự do toàn bộ các mặt chưa giải (M, R, U, F) để ghép khối ít bước nhất.',
      },
      {
        title: '2. Second Block (Khối 1x2x3 bên phải)',
        goal: 'Xây khối 1x2x3 đối xứng ở mặt R chỉ bằng nhóm nước R, r, U, M.',
        demoAlg: "R U R' U' M' U R U' r'",
        mask: 'f2l',
        tip: 'Không làm hỏng khối bên trái; luyện nhìn cạnh DR trước rồi ghép 2 cặp còn lại.',
      },
      {
        title: '3. CMLL (Corners of Last Layer)',
        goal: 'Giải đồng thời hướng và vị trí 4 góc tầng trên mà không cần giữ lớp giữa M.',
        demoAlg: "R U2 R' U' R U R' U' R U' R'",
        mask: 'cmll',
        tip: 'Vì không cần bảo toàn lớp M nên nhiều công thức CMLL ngắn hơn hẳn COLL của CFOP.',
      },
      {
        title: '4. LSE (Last Six Edges)',
        goal: 'Định hướng 6 cạnh còn lại (EO), giải cạnh UL/UR, rồi hoàn tất lớp M chỉ bằng M và U.',
        demoAlg: "M' U M U2 M' U M",
        mask: 'full',
        tip: 'LSE có tốc độ TPS rất cao vì tay gần như không đổi grip (chỉ dùng ngón áp út đẩy M\' và trỏ đẩy U).',
      },
    ],
  },
  {
    id: 'zz',
    name: 'ZZ Method',
    subtitle: 'EO First → ZZF2L (R, U, L) → Last Layer — Không xoay khối',
    level: 'Trung cấp → Nâng cao',
    avgMoves: '48 – 55 bước',
    targetTime: '8s – 22s',
    summary:
      'Định hướng toàn bộ 12 cạnh ngay từ bước đầu tiên (EOLine / EOCross). Nhờ tất cả cạnh đã "tốt" (oriented), phần F2L sau đó giải hoàn toàn bằng 3 mặt R, U, L mà không bao giờ cần xoay khối hay dùng F/B!',
    pros: [
      'Không cần xoay cả khối (0 rotations) trong suốt F2L — cực lợi cho giải một tay (OH).',
      'Khi xong F2L, dấu cộng vàng (EO) đã tự động hình thành sẵn, giảm mạnh số case tầng cuối (chỉ còn 7 OCLL hoặc dùng COLL/ZBLL).',
    ],
    cons: [
      'Bước nhận diện cạnh xấu (Bad Edges) trong 15 giây Inspection khá khó với người mới.',
    ],
    steps: [
      {
        title: '1. EOCross / EOLine (Định hướng toàn bộ cạnh)',
        goal: 'Phát hiện các cạnh xấu (Bad Edges) và xoay F/B để lật chúng thành cạnh tốt, đồng thời tạo Cross.',
        demoAlg: "F U' R' F' D2",
        mask: 'eo',
        tip: 'Mỗi nước F hoặc B quarter-turn sẽ lật trạng thái của đúng 4 cạnh nằm trên mặt đó.',
      },
      {
        title: '2. ZZF2L (Chỉ dùng R, U, L)',
        goal: 'Hoàn thiện 2 khối 1x2x3 bên trái và phải mà không xoay khối, không dùng F/B.',
        demoAlg: "R U' R' U R U R'",
        mask: 'f2l',
        tip: 'Chỉ dùng R, U, L giúp mắt dễ theo dõi (lookahead) vì các mặt luôn giữ nguyên vị trí.',
      },
      {
        title: '3. Tầng cuối (OCLL/PLL hoặc COLL/ZBLL)',
        goal: 'Vì dấu cộng vàng đã có sẵn, chỉ cần 7 case OLL góc (hoặc 1 bước ZBLL nâng cao).',
        demoAlg: "R U R' U R U' R' U R U2 R'",
        mask: 'oll',
        tip: 'ZZ là phương pháp lý tưởng nhất để học COLL và ZBLL vì cạnh mặt trên luôn đã định hướng sẵn.',
      },
    ],
  },
];
