import {
  BiomeDef,
  BiomeId,
  CharacterClassDef,
  CharacterClassId,
  ElementType,
  EquipSlot,
  ItemRarity,
  QuestDef,
  RpgItem,
  RpgSkillDef,
  RpgState,
} from '../types/rpg';
import { MonsterSpecies } from '../engine/monsterRigs';

export const RARITY_META: Record<
  ItemRarity,
  { label: string; color: string; border: string; mult: number }
> = {
  common: { label: 'Thường', color: '#cbd5e1', border: 'border-slate-500/40', mult: 1.0 },
  rare: { label: 'Hiếm', color: '#38bdf8', border: 'border-sky-500/50', mult: 1.32 },
  epic: { label: 'Sử Thi', color: '#a855f7', border: 'border-purple-500/55', mult: 1.7 },
  legendary: { label: 'Huyền Thoại', color: '#f59e0b', border: 'border-amber-500/60', mult: 2.25 },
  mythic: { label: 'Thần Thoại', color: '#f43f5e', border: 'border-rose-500/70', mult: 3.0 },
};

export const ELEMENT_LABELS: Record<ElementType, { label: string; color: string }> = {
  physical: { label: 'Vật Lý', color: '#e2e8f0' },
  fire: { label: 'Hỏa', color: '#f97316' },
  ice: { label: 'Băng', color: '#38bdf8' },
  lightning: { label: 'Lôi', color: '#eab308' },
  wind: { label: 'Phong', color: '#34d399' },
  shadow: { label: 'Hắc Ám', color: '#a855f7' },
  holy: { label: 'Thánh Quang', color: '#fde047' },
  void: { label: 'Hư Không', color: '#ec4899' },
};

function makeSkills(
  prefix: string,
  el: ElementType,
  col: number,
  defs: Array<{
    key: 'Z' | 'X' | 'C' | 'V' | 'R';
    name: string;
    desc: string;
    cd: number;
    mp: number;
    pow: number;
    range: number;
    rad: number;
    kind: RpgSkillDef['kind'];
    st?: RpgSkillDef['statusEffect'];
  }>
): RpgSkillDef[] {
  return defs.map((d, i) => ({
    id: `${prefix}_${i}`,
    key: d.key,
    name: d.name,
    description: d.desc,
    cooldown: d.cd,
    manaCost: d.mp,
    powerMult: d.pow,
    range: d.range,
    radius: d.rad,
    element: el,
    kind: d.kind,
    statusEffect: d.st,
    color: col,
  }));
}

export const CHARACTER_CLASSES: Record<CharacterClassId, CharacterClassDef> = {
  swordmaster: {
    id: 'swordmaster',
    name: 'Kiếm Thánh',
    title: 'Swordmaster',
    weaponType: 'Trường Kiếm Thần Tốc',
    element: 'physical',
    accentColor: '#38bdf8',
    passiveName: 'Nhất Kiếm Đoạt Hồn',
    passiveDesc: 'Tăng +12% Tỉ lệ Chí Mạng và tốc độ ra đòn combo kiếm.',
    baseStats: { hp: 160, mp: 100, atk: 24, def: 14, spd: 1.08, crit: 0.22 },
    skills: makeSkills('swm', 'physical', 0x38bdf8, [
      { key: 'Z', name: 'Trảm Phong Liên Kích', desc: 'Chém sóng kiếm rộng 140° phía trước, gây choáng nhẹ.', cd: 4, mp: 14, pow: 1.85, range: 13, rad: 9, kind: 'cleave', st: 'stun' },
      { key: 'X', name: 'Xuyên Tâm Kiếm', desc: 'Lướt nhanh tới trước kèm đường kiếm chí mạng.', cd: 6, mp: 18, pow: 2.35, range: 22, rad: 6.5, kind: 'dash_strike', st: 'bleed' },
      { key: 'C', name: 'Kiếm Khí Xoáy', desc: 'Phóng luồng kiếm khí xuyên phá mục tiêu từ xa.', cd: 5.5, mp: 16, pow: 1.95, range: 46, rad: 5.5, kind: 'projectile' },
      { key: 'V', name: 'Hộ Thể Kiếm Ý', desc: 'Hồi phục sinh lực & tạo vòng xung kích đẩy lùi địch.', cd: 10, mp: 24, pow: 1.5, range: 0, rad: 12, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Vạn Kiếm Quy Tông', desc: 'Bùng nổ bão kiếm quanh người sát thương cực lớn.', cd: 18, mp: 40, pow: 4.4, range: 0, rad: 20, kind: 'ultimate', st: 'stun' },
    ]),
  },
  dragon_knight: {
    id: 'dragon_knight',
    name: 'Long Kỵ Sĩ',
    title: 'Dragon Knight',
    weaponType: 'Long Thương Hỏa Diễm',
    element: 'fire',
    accentColor: '#f97316',
    passiveName: 'Huyết Mạch Rồng Lửa',
    passiveDesc: 'Tăng +25% Sinh lực tối đa và gây thiêu đốt theo thời gian.',
    baseStats: { hp: 215, mp: 95, atk: 26, def: 20, spd: 1.0, crit: 0.16 },
    skills: makeSkills('drk', 'fire', 0xf97316, [
      { key: 'Z', name: 'Long Nha Trảm', desc: 'Quét thương rực lửa thiêu đốt mọi quái vật phía trước.', cd: 4.5, mp: 14, pow: 1.9, range: 14, rad: 9.5, kind: 'cleave', st: 'burn' },
      { key: 'X', name: 'Long Xung Phá Trận', desc: 'Lao thẳng về phía kẻ địch như chiến long.', cd: 6.5, mp: 18, pow: 2.4, range: 24, rad: 7, kind: 'dash_strike', st: 'burn' },
      { key: 'C', name: 'Hơi Thở Long Thần', desc: 'Bắn cầu hỏa long bùng nổ khi va chạm.', cd: 6, mp: 20, pow: 2.25, range: 45, rad: 7, kind: 'projectile', st: 'burn' },
      { key: 'V', name: 'Lân Giáp Bất Diệt', desc: 'Tạo giáp vảy rồng hồi máu & phản sát thương lửa.', cd: 11, mp: 22, pow: 1.6, range: 0, rad: 11, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Thiên Long Giáng Thế', desc: 'Chấn động hỏa diễm diện rộng làm choáng toàn bộ Boss gần.', cd: 19, mp: 42, pow: 4.7, range: 0, rad: 22, kind: 'ultimate', st: 'burn' },
    ]),
  },
  shadow_assassin: {
    id: 'shadow_assassin',
    name: 'Ảnh Sát Thủ',
    title: 'Shadow Assassin',
    weaponType: 'Song Đoản Đao Hư Ảo',
    element: 'shadow',
    accentColor: '#a855f7',
    passiveName: 'Bước Chân Bóng Đêm',
    passiveDesc: 'Tăng +18% Tốc độ di chuyển và +18% Tỉ lệ Chí Mạng.',
    baseStats: { hp: 140, mp: 115, atk: 27, def: 10, spd: 1.18, crit: 0.34 },
    skills: makeSkills('shd', 'shadow', 0xa855f7, [
      { key: 'Z', name: 'Liên Hoàn Đoản Kích', desc: 'Chém kép cực nhanh gây xuất huyết.', cd: 3.2, mp: 12, pow: 1.85, range: 11, rad: 7.5, kind: 'cleave', st: 'bleed' },
      { key: 'X', name: 'Thuấn Ảnh Kích', desc: 'Lướt xuyên mục tiêu để lại dư ảnh tím.', cd: 4.8, mp: 16, pow: 2.5, range: 26, rad: 6, kind: 'dash_strike', st: 'bleed' },
      { key: 'C', name: 'Phi Tiêu Bóng Tối', desc: 'Phóng phi tiêu hắc ám tầm xa tốc độ cao.', cd: 4, mp: 14, pow: 1.9, range: 50, rad: 5, kind: 'projectile' },
      { key: 'V', name: 'Ẩn Thân Hồi Phục', desc: 'Giải trừ nguy hiểm, hồi HP & nổ sóng bóng tối.', cd: 9, mp: 20, pow: 1.4, range: 0, rad: 10, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Huyết Nguyệt Ám Sát', desc: 'Cơn lốc song đao kết liễu diện rộng.', cd: 16, mp: 38, pow: 4.8, range: 0, rad: 18, kind: 'ultimate', st: 'bleed' },
    ]),
  },
  arcane_mage: {
    id: 'arcane_mage',
    name: 'Đại Pháp Sư',
    title: 'Arcane Mage',
    weaponType: 'Quyền Trượng Tinh Tú',
    element: 'ice',
    accentColor: '#60a5fa',
    passiveName: 'Dòng Chảy Ma Lực',
    passiveDesc: 'Tăng +40% MP tối đa và hồi mana nhanh gấp đôi.',
    baseStats: { hp: 138, mp: 165, atk: 28, def: 11, spd: 1.02, crit: 0.22 },
    skills: makeSkills('arc', 'ice', 0x38bdf8, [
      { key: 'Z', name: 'Băng Sương Bùng Nổ', desc: 'Vòng băng giá xung quanh đóng băng quái vật.', cd: 5, mp: 18, pow: 2.0, range: 0, rad: 14, kind: 'nova', st: 'freeze' },
      { key: 'X', name: 'Tinh Tú Dịch Chuyển', desc: 'Lướt không gian tạo vụ nổ bí thuật.', cd: 6, mp: 18, pow: 1.95, range: 24, rad: 8, kind: 'dash_strike' },
      { key: 'C', name: 'Quả Cầu Bí Thuật', desc: 'Bắn cầu năng lượng nổ tung diện rộng.', cd: 3.8, mp: 16, pow: 2.35, range: 58, rad: 7, kind: 'projectile', st: 'freeze' },
      { key: 'V', name: 'Kết Giới Ma Pháp', desc: 'Hồi sinh lực và đẩy văng kẻ thù áp sát.', cd: 10, mp: 24, pow: 1.4, range: 0, rad: 12, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Thiên Thạch Băng Hàn', desc: 'Triệu hồi vụ nổ ma pháp đóng băng toàn chiến trường.', cd: 18, mp: 48, pow: 4.9, range: 0, rad: 24, kind: 'ultimate', st: 'freeze' },
    ]),
  },
  storm_samurai: {
    id: 'storm_samurai',
    name: 'Lôi Kiếm Sĩ',
    title: 'Storm Samurai',
    weaponType: 'Katana Sấm Sét',
    element: 'lightning',
    accentColor: '#eab308',
    passiveName: 'Nhất Thiểm Lôi Đình',
    passiveDesc: 'Mỗi đòn đánh có cơ hội gây Tê Liệt và tăng tốc độ.',
    baseStats: { hp: 158, mp: 110, atk: 26, def: 13, spd: 1.14, crit: 0.27 },
    skills: makeSkills('sam', 'lightning', 0xfacc15, [
      { key: 'Z', name: 'Cưỡi Gió Chém Sét', desc: 'Đường kiếm katana kéo theo tia chớp choáng.', cd: 3.8, mp: 14, pow: 1.95, range: 13, rad: 9, kind: 'cleave', st: 'stun' },
      { key: 'X', name: 'Lôi Quang Nhất Thiểm', desc: 'Lướt tức thời chém sét xuyên hàng ngũ địch.', cd: 5.5, mp: 18, pow: 2.55, range: 26, rad: 7, kind: 'dash_strike', st: 'stun' },
      { key: 'C', name: 'Sóng Điện Quang', desc: 'Phóng lưỡi liềm sét tốc độ cao.', cd: 4.5, mp: 15, pow: 2.0, range: 48, rad: 6, kind: 'projectile', st: 'stun' },
      { key: 'V', name: 'Tâm Pháp Tĩnh Lặng', desc: 'Hồi phục sinh lực & giải phóng điện trường.', cd: 10, mp: 20, pow: 1.5, range: 0, rad: 11, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Lôi Thần Hàng Lâm', desc: 'Giáng sét liên hoàn hủy diệt toàn bộ Boss xung quanh.', cd: 17, mp: 42, pow: 4.65, range: 0, rad: 21, kind: 'ultimate', st: 'stun' },
    ]),
  },
  divine_paladin: {
    id: 'divine_paladin',
    name: 'Thánh Kỵ Sĩ',
    title: 'Divine Paladin',
    weaponType: 'Đại Kiếm Thánh Quang',
    element: 'holy',
    accentColor: '#fde047',
    passiveName: 'Khiên Ánh Sáng',
    passiveDesc: 'Tăng +35% Giáp phòng thủ và hồi phục HP bền bỉ.',
    baseStats: { hp: 230, mp: 115, atk: 22, def: 24, spd: 0.98, crit: 0.15 },
    skills: makeSkills('pal', 'holy', 0xfde047, [
      { key: 'Z', name: 'Thánh Quang Phán Quyết', desc: 'Quét kiếm ánh sáng đẩy lùi và làm choáng.', cd: 4.5, mp: 15, pow: 1.85, range: 13, rad: 10, kind: 'cleave', st: 'stun' },
      { key: 'X', name: 'Thánh Xung Kích', desc: 'Lao tới húc khiên thánh quang cực mạnh.', cd: 6.5, mp: 18, pow: 2.1, range: 20, rad: 8, kind: 'dash_strike', st: 'stun' },
      { key: 'C', name: 'Thương Ánh Sáng', desc: 'Ném ngọn giáo ánh sáng tầm xa.', cd: 5.5, mp: 16, pow: 2.0, range: 48, rad: 6, kind: 'projectile' },
      { key: 'V', name: 'Thánh Lễ Hồi Sinh', desc: 'Hồi lượng lớn HP và tạo hào quang thanh tẩy.', cd: 9, mp: 24, pow: 1.8, range: 0, rad: 13, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Thần Phạt Vĩnh Hằng', desc: 'Cột sáng khổng lồ thiêu rụi quái vật.', cd: 18, mp: 42, pow: 4.4, range: 0, rad: 22, kind: 'ultimate', st: 'stun' },
    ]),
  },
  demon_hunter: {
    id: 'demon_hunter',
    name: 'Thợ Săn Quỷ',
    title: 'Demon Hunter',
    weaponType: 'Song Súng & Lưỡi Hái Bạc',
    element: 'fire',
    accentColor: '#ef4444',
    passiveName: 'Diệt Ma Chi Nhãn',
    passiveDesc: 'Gây thêm +22% sát thương lên Boss và Quái Khổng Lồ.',
    baseStats: { hp: 155, mp: 110, atk: 27, def: 12, spd: 1.12, crit: 0.28 },
    skills: makeSkills('dhu', 'fire', 0xf43f5e, [
      { key: 'Z', name: 'Loạn Xạ Bạc', desc: 'Quét đạn lửa bạc hình quạt phía trước.', cd: 4, mp: 14, pow: 1.9, range: 16, rad: 9, kind: 'cleave', st: 'burn' },
      { key: 'X', name: 'Nhào Lộn Bắn Tỉa', desc: 'Lướt né đòn đồng thời gây nổ xung kích.', cd: 5.2, mp: 16, pow: 2.15, range: 22, rad: 7, kind: 'dash_strike' },
      { key: 'C', name: 'Đạn Xuyên Giáp Địa Ngục', desc: 'Bắn phát đạn hỏa ngục nổ mạnh tầm xa.', cd: 4.2, mp: 16, pow: 2.35, range: 55, rad: 6, kind: 'projectile', st: 'burn' },
      { key: 'V', name: 'Thuốc Thánh Hồi Phục', desc: 'Hồi máu nhanh & nổ lựu đạn đẩy lùi.', cd: 10, mp: 20, pow: 1.5, range: 0, rad: 11, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Mưa Đạn Hủy Diệt', desc: 'Xả bão hỏa lực diện rộng xung quanh.', cd: 17, mp: 40, pow: 4.6, range: 0, rad: 21, kind: 'ultimate', st: 'burn' },
    ]),
  },
  spirit_archer: {
    id: 'spirit_archer',
    name: 'Tinh Linh Cung',
    title: 'Spirit Archer',
    weaponType: 'Trường Cung Phong Linh',
    element: 'wind',
    accentColor: '#34d399',
    passiveName: 'Mắt Ưng Rừng Xanh',
    passiveDesc: 'Tăng tầm đánh xa và tốc độ hồi thể lực lướt gió.',
    baseStats: { hp: 144, mp: 120, atk: 25, def: 11, spd: 1.16, crit: 0.3 },
    skills: makeSkills('spa', 'wind', 0x34d399, [
      { key: 'Z', name: 'Bão Tên Xanh', desc: 'Bắn chùm tên gió đẩy lùi địch gần.', cd: 4, mp: 14, pow: 1.8, range: 18, rad: 10, kind: 'cleave' },
      { key: 'X', name: 'Bước Nhảy Gió Lốc', desc: 'Lướt gió nhanh thoát vòng vây.', cd: 5, mp: 15, pow: 2.0, range: 25, rad: 7, kind: 'dash_strike' },
      { key: 'C', name: 'Mũi Tên Thần Tốc', desc: 'Bắn mũi tên xuyên phá tầm siêu xa.', cd: 3.2, mp: 12, pow: 2.3, range: 64, rad: 5.5, kind: 'projectile' },
      { key: 'V', name: 'Làn Gió Chữa Lành', desc: 'Hồi HP & tăng tốc phản công.', cd: 9.5, mp: 20, pow: 1.4, range: 0, rad: 11, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Mưa Tên Tinh Linh', desc: 'Triệu hồi bão tên phong linh diện rộng.', cd: 17, mp: 40, pow: 4.55, range: 0, rad: 22, kind: 'ultimate' },
    ]),
  },
  blood_reaper: {
    id: 'blood_reaper',
    name: 'Tử Thần Huyết Liêm',
    title: 'Blood Reaper',
    weaponType: 'Đại Lưỡi Hái Huyết Nguyệt',
    element: 'shadow',
    accentColor: '#e11d48',
    passiveName: 'Hấp Huyết Hồn',
    passiveDesc: 'Hồi 4% HP mỗi khi tung kỹ năng trúng mục tiêu.',
    baseStats: { hp: 172, mp: 105, atk: 27, def: 14, spd: 1.07, crit: 0.25 },
    skills: makeSkills('blr', 'shadow', 0xe11d48, [
      { key: 'Z', name: 'Xoáy Lưỡi Hái Máu', desc: 'Vung lưỡi hái quét vòng tròn gây chảy máu.', cd: 4.2, mp: 14, pow: 1.95, range: 13, rad: 10, kind: 'cleave', st: 'bleed' },
      { key: 'X', name: 'Tử Thần Đột Kích', desc: 'Lướt cướp sinh lực mọi mục tiêu trên đường.', cd: 6, mp: 18, pow: 2.4, range: 23, rad: 7, kind: 'dash_strike', st: 'bleed' },
      { key: 'C', name: 'Huyết Cầu Ám Ảnh', desc: 'Ném cầu máu nổ tung từ xa.', cd: 5, mp: 16, pow: 2.1, range: 46, rad: 6.5, kind: 'projectile', st: 'bleed' },
      { key: 'V', name: 'Khế Ước Huyết Tế', desc: 'Hấp thụ năng lượng hồi mạnh HP.', cd: 9.5, mp: 22, pow: 1.75, range: 0, rad: 12, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Địa Ngục Huyết Hải', desc: 'Bùng nổ sóng tử thần diện rộng cực mạnh.', cd: 18, mp: 42, pow: 4.75, range: 0, rad: 21, kind: 'ultimate', st: 'bleed' },
    ]),
  },
  elemental_summoner: {
    id: 'elemental_summoner',
    name: 'Triệu Hồi Sư',
    title: 'Elemental Summoner',
    weaponType: 'Pháp Điển Tứ Linh',
    element: 'wind',
    accentColor: '#2dd4bf',
    passiveName: 'Cộng Hưởng Nguyên Tố',
    passiveDesc: 'Tăng +25% phạm vi kỹ năng diện rộng và hồi MP nhanh.',
    baseStats: { hp: 150, mp: 155, atk: 25, def: 13, spd: 1.03, crit: 0.2 },
    skills: makeSkills('sum', 'wind', 0x2dd4bf, [
      { key: 'Z', name: 'Tinh Linh Bão Táp', desc: 'Vòng xoáy nguyên tố đánh văng mọi kẻ địch.', cd: 4.8, mp: 16, pow: 1.95, range: 0, rad: 14, kind: 'nova', st: 'stun' },
      { key: 'X', name: 'Ngự Phong Tiến Công', desc: 'Lướt theo lốc xoáy xuyên đội hình địch.', cd: 6, mp: 18, pow: 2.1, range: 23, rad: 8, kind: 'dash_strike' },
      { key: 'C', name: 'Linh Cầu Tứ Tượng', desc: 'Bắn linh cầu nguyên tố đuổi nổ mạnh.', cd: 4, mp: 15, pow: 2.25, range: 52, rad: 7, kind: 'projectile', st: 'burn' },
      { key: 'V', name: 'Thánh Địa Tinh Linh', desc: 'Tạo vòng bảo hộ hồi HP diện rộng.', cd: 10, mp: 24, pow: 1.6, range: 0, rad: 13, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Tứ Linh Cộng Hưởng', desc: 'Kích nổ đại pháp trận bốn nguyên tố.', cd: 18, mp: 45, pow: 4.7, range: 0, rad: 23, kind: 'ultimate', st: 'freeze' },
    ]),
  },
  void_warrior: {
    id: 'void_warrior',
    name: 'Chiến Binh Hư Không',
    title: 'Void Warrior',
    weaponType: 'Đại Phủ Hư Vô',
    element: 'void',
    accentColor: '#ec4899',
    passiveName: 'Xé Rách Không Gian',
    passiveDesc: 'Đòn đánh nặng và kỹ năng gây sát thương xuyên giáp.',
    baseStats: { hp: 195, mp: 110, atk: 28, def: 17, spd: 1.02, crit: 0.22 },
    skills: makeSkills('voi', 'void', 0xec4899, [
      { key: 'Z', name: 'Búa Chấn Hư Không', desc: 'Đập nát mặt đất tạo sóng chấn động tím.', cd: 4.8, mp: 16, pow: 2.05, range: 13, rad: 10.5, kind: 'cleave', st: 'stun' },
      { key: 'X', name: 'Hư Không Thuấn Bộ', desc: 'Xé không gian lao tới đập gãy giáp địch.', cd: 6.2, mp: 18, pow: 2.45, range: 24, rad: 8, kind: 'dash_strike', st: 'stun' },
      { key: 'C', name: 'Vết Nứt Hư Vô', desc: 'Phóng mảnh vỡ không gian nổ tầm xa.', cd: 5, mp: 18, pow: 2.2, range: 48, rad: 6.5, kind: 'projectile' },
      { key: 'V', name: 'Hấp Thụ Hư Không', desc: 'Hồi phục sinh lực & kích nổ năng lượng tối.', cd: 10, mp: 22, pow: 1.6, range: 0, rad: 12, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Hố Đen Hủy Diệt', desc: 'Bùng nổ trọng lực hư không xé nát Boss.', cd: 19, mp: 44, pow: 5.0, range: 0, rad: 22, kind: 'ultimate', st: 'stun' },
    ]),
  },
  celestial_guardian: {
    id: 'celestial_guardian',
    name: 'Thiên Giới Thủ Vệ',
    title: 'Celestial Guardian',
    weaponType: 'Thần Kích Tinh Hà',
    element: 'holy',
    accentColor: '#38bdf8',
    passiveName: 'Bất Khuất Tinh Hà',
    passiveDesc: 'Tăng cả Giáp, HP và sát thương phản đòn khi Parry.',
    baseStats: { hp: 225, mp: 125, atk: 24, def: 22, spd: 1.02, crit: 0.18 },
    skills: makeSkills('cel', 'holy', 0x7dd3fc, [
      { key: 'Z', name: 'Thiên Kích Quét Ngang', desc: 'Vung thần kích quét sóng ánh sáng.', cd: 4.5, mp: 15, pow: 1.9, range: 14, rad: 10, kind: 'cleave', st: 'stun' },
      { key: 'X', name: 'Lưu Tinh Giáng Kích', desc: 'Lao xuống như sao băng gây choáng diện rộng.', cd: 6, mp: 18, pow: 2.35, range: 22, rad: 8.5, kind: 'dash_strike', st: 'stun' },
      { key: 'C', name: 'Tia Sáng Thiên Hà', desc: 'Bắn chùm tinh quang tầm xa cực chuẩn.', cd: 4.8, mp: 16, pow: 2.1, range: 54, rad: 6, kind: 'projectile' },
      { key: 'V', name: 'Phước Lành Vĩnh Hằng', desc: 'Hồi phục HP dồi dào & tạo sóng bảo vệ.', cd: 9.5, mp: 24, pow: 1.8, range: 0, rad: 13, kind: 'heal_shield' },
      { key: 'R', name: 'Tuyệt Kỹ: Tinh Hà Phán Quyết', desc: 'Triệu hồi trận pháp tinh tú bùng nổ cực đại.', cd: 18, mp: 44, pow: 4.75, range: 0, rad: 23, kind: 'ultimate', st: 'stun' },
    ]),
  },
};

export const CLASS_LIST: CharacterClassDef[] = Object.values(CHARACTER_CLASSES);

// 10 DISTINCT ECOLOGICAL BIOMES OF THE ETERNAL WORLD
export const ETERNAL_BIOMES: BiomeDef[] = [
  {
    id: 'kingdom_of_dawn',
    name: 'Vương Quốc Bình Minh',
    subtitle: 'Kingdom of Dawn',
    recommendedLevel: 1,
    center: [0, 0],
    radius: 175,
    baseY: 6,
    groundColor: 0x4ade80,
    accentColor: 0xfbbf24,
    skyTop: 0x1d4ed8,
    skyHorizon: 0x93c5fd,
    fogColor: 0xbae6fd,
    weather: 'clear',
    landmarkName: 'Thành Cổ Bình Minh',
    npcName: 'Tư Tế Lyra',
    npcRole: 'Người Giữ Phong Ấn Thứ Nhất',
    npcDialogue: 'Chào Dũng Sĩ! Bảy Phong Ấn Vĩnh Hằng đang nứt vỡ. Hãy thanh tẩy quái thú quanh Thành Bình Minh và hạ Titan Đá!',
    bossName: 'Aegis Titan Bình Minh',
    bossSpecies: 'golem',
    bossLevel: 5,
    lore: 'Vùng đất khởi nguồn tràn ngập ánh nắng sớm mai, bảo vệ Phong Ấn Ánh Sáng.',
  },
  {
    id: 'emerald_forest',
    name: 'Rừng Ngọc Cổ Đại',
    subtitle: 'Ancient Emerald Forest',
    recommendedLevel: 3,
    center: [-300, -140],
    radius: 165,
    baseY: 10,
    groundColor: 0x15803d,
    accentColor: 0x34d399,
    skyTop: 0x065f46,
    skyHorizon: 0x6ee7b7,
    fogColor: 0xa7f3d0,
    weather: 'leaves',
    landmarkName: 'Đền Cây Thế Giới',
    npcName: 'Trưởng Lão Sylvan',
    npcRole: 'Hiền Triết Rừng Xanh',
    npcDialogue: 'Độc chướng đang lan từ hang Nhện Chúa. Hãy giữ vững kiếm khí và bảo vệ Đền Cây Thế Giới!',
    bossName: 'Nữ Hoàng Nhện Ngọc Bích',
    bossSpecies: 'spider',
    bossLevel: 10,
    lore: 'Khu rừng cổ thụ ngàn năm với cây cối khổng lồ và tàn tích tinh linh.',
  },
  {
    id: 'dragonfall_mountains',
    name: 'Dãy Núi Long Thần',
    subtitle: 'Dragonfall Mountains',
    recommendedLevel: 6,
    center: [310, -160],
    radius: 170,
    baseY: 28,
    groundColor: 0x64748b,
    accentColor: 0xf97316,
    skyTop: 0x1e3a8a,
    skyHorizon: 0x94a3b8,
    fogColor: 0xcbd5e1,
    weather: 'clear',
    landmarkName: 'Đỉnh Tế Long Thần',
    npcName: 'Chiến Tướng Kaelen',
    npcRole: 'Đội Trưởng Long Vệ',
    npcDialogue: 'Trên đỉnh núi cao, Hỏa Long Cổ Đại đã thức giấc. Dùng Kỹ năng né và Parry để khắc chế hơi thở rồng!',
    bossName: 'Ignis — Cổ Long Vương',
    bossSpecies: 'dragon',
    bossLevel: 16,
    lore: 'Những đỉnh núi đá cao chót vót nơi lưu giữ hài cốt và tàn tích Long Tộc.',
  },
  {
    id: 'frozen_eternity',
    name: 'Vùng Đất Băng Vĩnh Cửu',
    subtitle: 'Frozen Eternity',
    recommendedLevel: 9,
    center: [-290, 270],
    radius: 165,
    baseY: 18,
    groundColor: 0xe0f2fe,
    accentColor: 0x38bdf8,
    skyTop: 0x0f172a,
    skyHorizon: 0x7dd3fc,
    fogColor: 0xdbeafe,
    weather: 'snow',
    landmarkName: 'Pháo Đài Băng Giá',
    npcName: 'Pháp Sư Freya',
    npcRole: 'Người Gác Tuyết Sơn',
    npcDialogue: 'Cơn bão tuyết mang theo Cỗ Máy Băng cổ đại. Hãy thu thập Tinh Hoa Băng để rèn trang bị Sử Thi!',
    bossName: 'Frost Titan Pháo Đài',
    bossSpecies: 'golem',
    bossLevel: 22,
    lore: 'Vương quốc đóng băng ngàn năm với những ngọn tháp pha lê lấp lánh.',
  },
  {
    id: 'crimson_desert',
    name: 'Sa Mạc Đỏ',
    subtitle: 'Crimson Desert',
    recommendedLevel: 12,
    center: [300, 260],
    radius: 165,
    baseY: 8,
    groundColor: 0xd97706,
    accentColor: 0xfef08a,
    skyTop: 0x9a3412,
    skyHorizon: 0xfdba74,
    fogColor: 0xfed7aa,
    weather: 'sand',
    landmarkName: 'Kim Tự Tháp Mặt Trời',
    npcName: 'Nhà Thám Hiểm Zara',
    npcRole: 'Thợ Săn Kho Báu',
    npcDialogue: 'Dưới lớp cát đỏ là Kim Tự Tháp Cổ. Đánh bại Vua Bọ Cạp & Thú Cát để mở khóa kho báu!',
    bossName: 'Anubis Chiến Giáp Sa Mạc',
    bossSpecies: 'mech',
    bossLevel: 28,
    lore: 'Những đụn cát đỏ rực và Kim Tự Tháp chứa bí mật nền văn minh cổ.',
  },
  {
    id: 'abyssal_ocean',
    name: 'Đại Dương Vực Sâu',
    subtitle: 'Abyssal Ocean',
    recommendedLevel: 15,
    center: [0, 440],
    radius: 160,
    baseY: 2,
    groundColor: 0x0e7490,
    accentColor: 0x22d3ee,
    skyTop: 0x082f49,
    skyHorizon: 0x0284c7,
    fogColor: 0x0369a1,
    weather: 'rain',
    landmarkName: 'Đền San Hô Chìm',
    npcName: 'Thuyền Trưởng Nero',
    npcRole: 'Thủ Lĩnh Hải Hạm',
    npcDialogue: 'Biển sâu đang dậy sóng! Dùng cầu đá và cánh lướt để vượt qua những hòn đảo san hô.',
    bossName: 'Leviathan Slime Vực Sâu',
    bossSpecies: 'slime',
    bossLevel: 34,
    lore: 'Quần đảo san hô rực rỡ vây quanh đền thờ cổ giữa đại dương xanh thẳm.',
  },
  {
    id: 'celestial_islands',
    name: 'Quần Đảo Thiên Không',
    subtitle: 'Celestial Islands',
    recommendedLevel: 18,
    center: [0, -430],
    radius: 170,
    baseY: 46,
    groundColor: 0xf8fafc,
    accentColor: 0xfde047,
    skyTop: 0x1e40af,
    skyHorizon: 0xe0f2fe,
    fogColor: 0xf0f9ff,
    weather: 'holy_motes',
    landmarkName: 'Thánh Điện Trên Mây',
    npcName: 'Tổng Thiên Sứ Seraph',
    npcRole: 'Người Bảo Hộ Thiên Giới',
    npcDialogue: 'Từ mặt đất, hãy leo bậc thang ánh sáng hoặc dùng phím Space để lướt cánh lên Thánh Điện Thiên Không!',
    bossName: 'Valiant Mech Thiên Giới',
    bossSpecies: 'mech',
    bossLevel: 40,
    lore: 'Những hòn đảo cẩm thạch trắng lơ lửng giữa tầng mây với cổng vòm vàng ròng.',
  },
  {
    id: 'volcanic_dominion',
    name: 'Vùng Đất Núi Lửa',
    subtitle: 'Volcanic Dominion',
    recommendedLevel: 22,
    center: [580, 40],
    radius: 165,
    baseY: 16,
    groundColor: 0x292524,
    accentColor: 0xef4444,
    skyTop: 0x270909,
    skyHorizon: 0x991b1b,
    fogColor: 0x450a0a,
    weather: 'embers',
    landmarkName: 'Miệng Núi Lửa Địa Ngục',
    npcName: 'Thợ Rèn Ignar',
    npcRole: 'Bậc Thầy Lò Rèn Dung Nham',
    npcDialogue: 'Ngọn lửa dung nham rèn nên những thần binh mạnh nhất. Hạ gục Hỏa Quỷ Chúa để lấy Lõi Dung Nham!',
    bossName: 'Molten Dragon Hủy Diệt',
    bossSpecies: 'dragon',
    bossLevel: 48,
    lore: 'Vùng đất bazan đen tuyền nứt nẻ dòng nham thạch nóng chảy rực đỏ.',
  },
  {
    id: 'shadow_empire',
    name: 'Đế Chế Bóng Tối',
    subtitle: 'Shadow Empire',
    recommendedLevel: 26,
    center: [-580, 40],
    radius: 165,
    baseY: 14,
    groundColor: 0x1e1b4b,
    accentColor: 0xa855f7,
    skyTop: 0x05020d,
    skyHorizon: 0x311042,
    fogColor: 0x1e1035,
    weather: 'shadow_motes',
    landmarkName: 'Thành Trì Hắc Ám',
    npcName: 'Kẻ Lưu Đày Vex',
    npcRole: 'Cựu Vệ Binh Bóng Tối',
    npcDialogue: 'Thành Trì Hắc Ám giam giữ Phong Ấn Thứ Sáu. Đừng để Chúa Quỷ Hư Không tiếp cận khi hắn nổi giận!',
    bossName: 'Malakor — Chúa Quỷ Hư Không',
    bossSpecies: 'demon',
    bossLevel: 55,
    lore: 'Vùng đất màn đêm vĩnh viễn với tháp obsidian và ánh sáng tím ma mị.',
  },
  {
    id: 'eternal_capital',
    name: 'Thủ Đô Vĩnh Hằng',
    subtitle: 'Eternal Capital',
    recommendedLevel: 30,
    center: [0, -210],
    radius: 135,
    baseY: 16,
    groundColor: 0x334155,
    accentColor: 0xfbbf24,
    skyTop: 0x0f172a,
    skyHorizon: 0xfde68a,
    fogColor: 0xcbd5e1,
    weather: 'holy_motes',
    landmarkName: 'Đại Điện Bảy Phong Ấn',
    npcName: 'Hoàng Đế Aurelius',
    npcRole: 'Vua Thủ Đô Vĩnh Hằng',
    npcDialogue: 'Chào mừng đến Thủ Đô Vĩnh Hằng! Khi bạn mạnh mẽ, hãy đối đầu Đế Vương Rồng Tối Thượng để giải phóng Đại Lục Omega!',
    bossName: 'Omega Sovereign — Hoàng Đế Rồng',
    bossSpecies: 'dragon',
    bossLevel: 65,
    lore: 'Trung tâm tráng lệ của cả lục địa, kết nối cổng dịch chuyển tới mọi vùng đất.',
  },
];

export interface RegionalMonsterArchetype {
  name: string;
  family: string;
  species: MonsterSpecies;
  scale: number;
  hp: number;
  atk: number;
  isBoss: boolean;
}

export const REGIONAL_MONSTER_ARCHETYPES: Record<BiomeId, RegionalMonsterArchetype[]> = {
  kingdom_of_dawn: [
    { name: 'Sói Thảo Nguyên', family: 'Beast', species: 'wolf', scale: 1.5, hp: 130, atk: 11, isBoss: false },
    { name: 'Slime Ánh Sáng', family: 'Magical Creature', species: 'slime', scale: 1.8, hp: 145, atk: 10, isBoss: false },
    { name: 'Vệ Binh Đá Cổ', family: 'Ancient Guardian', species: 'golem', scale: 2.3, hp: 260, atk: 16, isBoss: false },
  ],
  emerald_forest: [
    { name: 'Nhện Độc Rừng Sâu', family: 'Beast', species: 'spider', scale: 2.0, hp: 185, atk: 14, isBoss: false },
    { name: 'Thú Rừng Bóng Râm', family: 'Beast', species: 'wolf', scale: 1.75, hp: 170, atk: 15, isBoss: false },
    { name: 'Xác Ướp Cổ Thụ', family: 'Undead', species: 'zombie', scale: 1.65, hp: 165, atk: 14, isBoss: false },
  ],
  dragonfall_mountains: [
    { name: 'Tiểu Long Núi Đá', family: 'Dragon', species: 'dragon', scale: 2.1, hp: 280, atk: 19, isBoss: false },
    { name: 'Golem Thạch Anh', family: 'Elemental', species: 'golem', scale: 2.5, hp: 310, atk: 20, isBoss: false },
    { name: 'Chim Ưng Sắt Bay', family: 'Flying Creature', species: 'dragon', scale: 1.65, hp: 200, atk: 16, isBoss: false },
  ],
  frozen_eternity: [
    { name: 'Sói Tuyết Vĩnh Cửu', family: 'Beast', species: 'wolf', scale: 1.85, hp: 240, atk: 18, isBoss: false },
    { name: 'Slime Băng Tinh', family: 'Elemental', species: 'slime', scale: 2.1, hp: 250, atk: 17, isBoss: false },
    { name: 'Băng Binh Xác Sống', family: 'Undead', species: 'zombie', scale: 1.75, hp: 230, atk: 18, isBoss: false },
  ],
  crimson_desert: [
    { name: 'Nhện Cát Đỏ', family: 'Beast', species: 'spider', scale: 2.25, hp: 270, atk: 20, isBoss: false },
    { name: 'Chiến Cơ Cổ Đại', family: 'Ancient Guardian', species: 'mech', scale: 2.4, hp: 330, atk: 22, isBoss: false },
    { name: 'Kẻ Cướp Xác Ướp', family: 'Humanoid Enemy', species: 'zombie', scale: 1.8, hp: 240, atk: 19, isBoss: false },
  ],
  abyssal_ocean: [
    { name: 'Slime San Hô Khổng Lồ', family: 'Aquatic Creature', species: 'slime', scale: 2.35, hp: 310, atk: 21, isBoss: false },
    { name: 'Cua Nhện Biển Sâu', family: 'Aquatic Creature', species: 'spider', scale: 2.3, hp: 320, atk: 22, isBoss: false },
    { name: 'Thủy Quái Biến Dị', family: 'Magical Creature', species: 'demon', scale: 2.2, hp: 340, atk: 23, isBoss: false },
  ],
  celestial_islands: [
    { name: 'Người Máy Thiên Giới', family: 'Ancient Guardian', species: 'mech', scale: 2.5, hp: 380, atk: 24, isBoss: false },
    { name: 'Thần Thú Thiên Không', family: 'Flying Creature', species: 'wolf', scale: 2.0, hp: 320, atk: 22, isBoss: false },
    { name: 'Hộ Vệ Pha Lê', family: 'Elemental', species: 'golem', scale: 2.6, hp: 410, atk: 25, isBoss: false },
  ],
  volcanic_dominion: [
    { name: 'Quỷ Lửa Dung Nham', family: 'Demon', species: 'demon', scale: 2.4, hp: 440, atk: 27, isBoss: false },
    { name: 'Rồng Lửa Non', family: 'Dragon', species: 'dragon', scale: 2.3, hp: 450, atk: 28, isBoss: false },
    { name: 'Nhện Hỏa Ngục', family: 'Beast', species: 'spider', scale: 2.35, hp: 400, atk: 25, isBoss: false },
  ],
  shadow_empire: [
    { name: 'Ác Quỷ Bóng Đêm', family: 'Demon', species: 'demon', scale: 2.5, hp: 490, atk: 30, isBoss: false },
    { name: 'Tử Thi Hoàng Tộc', family: 'Undead', species: 'zombie', scale: 2.0, hp: 430, atk: 27, isBoss: false },
    { name: 'Chó Săn Địa Ngục', family: 'Beast', species: 'wolf', scale: 2.05, hp: 420, atk: 28, isBoss: false },
  ],
  eternal_capital: [
    { name: 'Chiến Giáp Hoàng Gia', family: 'Ancient Guardian', species: 'mech', scale: 2.7, hp: 540, atk: 31, isBoss: false },
    { name: 'Long Vệ Hoàng Thành', family: 'Dragon', species: 'dragon', scale: 2.5, hp: 560, atk: 32, isBoss: false },
    { name: 'Ác Thần Sa Ngã', family: 'Demon', species: 'demon', scale: 2.6, hp: 550, atk: 32, isBoss: false },
  ],
};

export interface ItemTemplate {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  atk: number;
  def: number;
  hp: number;
  crit: number;
  element: ElementType;
  craftCoins: number;
  craftEssence: number;
}

export const ITEM_TEMPLATES: ItemTemplate[] = [
  { id: 'dawn_blade', name: 'Kiếm Bình Minh', slot: 'weapon', rarity: 'common', atk: 12, def: 0, hp: 0, crit: 0.03, element: 'physical', craftCoins: 25, craftEssence: 0 },
  { id: 'emerald_fang', name: 'Nanh Ngọc Bích', slot: 'weapon', rarity: 'rare', atk: 24, def: 2, hp: 20, crit: 0.06, element: 'wind', craftCoins: 60, craftEssence: 3 },
  { id: 'frost_halberd', name: 'Kích Băng Vĩnh Cửu', slot: 'weapon', rarity: 'epic', atk: 40, def: 4, hp: 40, crit: 0.08, element: 'ice', craftCoins: 140, craftEssence: 8 },
  { id: 'dragon_greatsword', name: 'Thần Kiếm Long Hồn', slot: 'weapon', rarity: 'legendary', atk: 65, def: 8, hp: 70, crit: 0.12, element: 'fire', craftCoins: 260, craftEssence: 16 },
  { id: 'omega_eternal_edge', name: 'Thần Binh Omega Vĩnh Hằng', slot: 'weapon', rarity: 'mythic', atk: 98, def: 12, hp: 120, crit: 0.18, element: 'holy', craftCoins: 480, craftEssence: 30 },

  { id: 'recruit_mail', name: 'Giáp Lính Mới', slot: 'armor', rarity: 'common', atk: 0, def: 8, hp: 35, crit: 0, element: 'physical', craftCoins: 20, craftEssence: 0 },
  { id: 'titan_plate', name: 'Giáp Titan Đá', slot: 'armor', rarity: 'rare', atk: 4, def: 18, hp: 75, crit: 0.02, element: 'physical', craftCoins: 65, craftEssence: 3 },
  { id: 'celestial_aegis', name: 'Thánh Giáp Thiên Không', slot: 'armor', rarity: 'epic', atk: 8, def: 30, hp: 130, crit: 0.04, element: 'holy', craftCoins: 150, craftEssence: 8 },
  { id: 'void_imperial_plate', name: 'Hoàng Giáp Hư Không', slot: 'armor', rarity: 'legendary', atk: 14, def: 46, hp: 210, crit: 0.06, element: 'void', craftCoins: 280, craftEssence: 16 },

  { id: 'sun_charm', name: 'Bùa Hộ Mệnh Bình Minh', slot: 'relic', rarity: 'rare', atk: 8, def: 6, hp: 40, crit: 0.05, element: 'holy', craftCoins: 55, craftEssence: 2 },
  { id: 'dragon_heart_orb', name: 'Ngọc Tim Long Thần', slot: 'relic', rarity: 'epic', atk: 18, def: 12, hp: 90, crit: 0.08, element: 'fire', craftCoins: 135, craftEssence: 7 },
  { id: 'seven_seals_crown', name: 'Ấn Ký Bảy Phong Ấn', slot: 'relic', rarity: 'mythic', atk: 36, def: 24, hp: 180, crit: 0.15, element: 'void', craftCoins: 420, craftEssence: 25 },
];

export function createItemFromTemplate(templateId: string, level = 1): RpgItem {
  const tpl = ITEM_TEMPLATES.find((t) => t.id === templateId) || ITEM_TEMPLATES[0];
  return {
    uid: `${tpl.id}_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    templateId: tpl.id,
    name: tpl.name,
    slot: tpl.slot,
    rarity: tpl.rarity,
    level,
    atkBonus: tpl.atk,
    defBonus: tpl.def,
    hpBonus: tpl.hp,
    critBonus: tpl.crit,
    element: tpl.element,
  };
}

export const STORY_QUESTS: QuestDef[] = [
  {
    id: 'q1_dawn_awakening',
    category: 'main',
    chapter: 'Chương I — Bảy Phong Ấn Vĩnh Hằng',
    title: 'Thức Tỉnh Tại Bình Minh',
    description: 'Tiêu diệt 4 quái vật đầu tiên để chứng minh sức mạnh tại Vương Quốc Bình Minh.',
    biomeId: 'kingdom_of_dawn',
    targetType: 'kill_any',
    targetValue: 4,
    rewardXp: 140,
    rewardCoins: 35,
    rewardItemTemplateId: 'titan_plate',
  },
  {
    id: 'q2_dawn_titan',
    category: 'boss',
    chapter: 'Chương II — Phong Ấn Thứ Nhất',
    title: 'Chinh Phục Aegis Titan',
    description: 'Đánh bại Boss Khổng Lồ (hoặc Boss vùng) để giải phóng Phong Ấn Bình Minh.',
    biomeId: 'kingdom_of_dawn',
    targetType: 'kill_boss',
    targetValue: 1,
    rewardXp: 260,
    rewardCoins: 75,
    rewardItemTemplateId: 'emerald_fang',
  },
  {
    id: 'q3_explore_biomes',
    category: 'main',
    chapter: 'Chương III — Hành Trình Đại Lục',
    title: 'Khám Phá 3 Vùng Sinh Thái',
    description: 'Di chuyển hoặc dùng Cổng Dịch Chuyển [M] khám phá ít nhất 3 vùng đất trên Đại Lục Omega.',
    biomeId: 'emerald_forest',
    targetType: 'visit_biome',
    targetValue: 3,
    rewardXp: 320,
    rewardCoins: 90,
    rewardItemTemplateId: 'sun_charm',
  },
  {
    id: 'q4_master_combat',
    category: 'side',
    chapter: 'Nhiệm Vụ Kỹ Năng',
    title: 'Bậc Thầy Chiến Đấu',
    description: 'Hạ gục 12 quái vật bằng Combo Kiếm và Kỹ Năng Lớp Nhân Vật.',
    biomeId: 'dragonfall_mountains',
    targetType: 'kill_any',
    targetValue: 12,
    rewardXp: 420,
    rewardCoins: 120,
    rewardItemTemplateId: 'dragon_heart_orb',
  },
  {
    id: 'q5_boss_slayer',
    category: 'boss',
    chapter: 'Chương IV — Thử Thách Vĩnh Hằng',
    title: 'Diệt Trừ 3 Thủ Lĩnh Khổng Lồ',
    description: 'Hạ 3 Boss Khổng Lồ bất kỳ để rèn Thần Binh Omega và bảo vệ Thủ Đô Vĩnh Hằng.',
    biomeId: 'eternal_capital',
    targetType: 'kill_boss',
    targetValue: 3,
    rewardXp: 800,
    rewardCoins: 250,
    rewardItemTemplateId: 'dragon_greatsword',
  },
];

export function xpRequiredForLevel(level: number): number {
  return Math.round(90 * Math.pow(level, 1.38));
}

export function getItemEffectiveStats(item: RpgItem | null) {
  if (!item) return { atk: 0, def: 0, hp: 0, crit: 0 };
  const mult = 1 + (item.level - 1) * 0.22;
  return {
    atk: Math.round(item.atkBonus * mult),
    def: Math.round(item.defBonus * mult),
    hp: Math.round(item.hpBonus * mult),
    crit: Number((item.critBonus * (1 + (item.level - 1) * 0.08)).toFixed(3)),
  };
}

export function computePlayerStats(rpg: RpgState) {
  const cls = CHARACTER_CLASSES[rpg.classId] || CHARACTER_CLASSES.swordmaster;
  const w = getItemEffectiveStats(rpg.equipped.weapon);
  const a = getItemEffectiveStats(rpg.equipped.armor);
  const r = getItemEffectiveStats(rpg.equipped.relic);

  const lvlBonusHp = (rpg.level - 1) * 22;
  const lvlBonusAtk = (rpg.level - 1) * 4;
  const lvlBonusDef = (rpg.level - 1) * 2;

  const maxHp = Math.round(cls.baseStats.hp + lvlBonusHp + rpg.attributes.vit * 14 + w.hp + a.hp + r.hp);
  const maxMp = Math.round(cls.baseStats.mp + (rpg.level - 1) * 8 + rpg.attributes.int * 10);
  const atk = Math.round(cls.baseStats.atk + lvlBonusAtk + rpg.attributes.str * 3.5 + rpg.attributes.int * 1.8 + w.atk + a.atk + r.atk);
  const def = Math.round(cls.baseStats.def + lvlBonusDef + rpg.attributes.vit * 1.5 + w.def + a.def + r.def);
  const critChance = Math.min(0.75, cls.baseStats.crit + rpg.attributes.agi * 0.008 + w.crit + a.crit + r.crit);
  const moveMult = cls.baseStats.spd + Math.min(0.25, rpg.attributes.agi * 0.006);
  const combatPower = Math.round(maxHp * 0.45 + atk * 4.2 + def * 3.1 + critChance * 350);

  return { cls, maxHp, maxMp, atk, def, critChance, moveMult, combatPower };
}

export function getBiomeAtPosition(x: number, z: number): BiomeDef {
  let best = ETERNAL_BIOMES[0];
  let bestScore = Infinity;
  for (const b of ETERNAL_BIOMES) {
    const d = Math.hypot(x - b.center[0], z - b.center[1]);
    // Favor tighter radius match so Eternal Capital inside the middle takes priority over overlapping centers
    const norm = d / b.radius;
    if (norm < bestScore) {
      bestScore = norm;
      best = b;
    }
  }
  return best;
}

export const POTION_SHOP = {
  hp: { id: 'hp_potion', name: 'Bình Máu Lớn (+50% HP)', key: '6', costCoins: 15, color: '#f43f5e' },
  mp: { id: 'mp_potion', name: 'Bình Ma Lực (+60% MP)', key: '7', costCoins: 12, color: '#38bdf8' },
} as const;

export const DEFAULT_RPG_STATE: RpgState = {
  classId: 'swordmaster',
  level: 1,
  xp: 0,
  statPoints: 2,
  skillPoints: 2,
  attributes: { str: 5, agi: 4, int: 4, vit: 5 },
  skillRanks: {},
  equipped: {
    weapon: {
      uid: 'starter_weapon',
      templateId: 'dawn_blade',
      name: 'Kiếm Bình Minh',
      slot: 'weapon',
      rarity: 'common',
      level: 1,
      atkBonus: 12,
      defBonus: 0,
      hpBonus: 0,
      critBonus: 0.03,
      element: 'physical',
    },
    armor: {
      uid: 'starter_armor',
      templateId: 'recruit_mail',
      name: 'Giáp Lính Mới',
      slot: 'armor',
      rarity: 'common',
      level: 1,
      atkBonus: 0,
      defBonus: 8,
      hpBonus: 35,
      critBonus: 0,
      element: 'physical',
    },
    relic: null,
  },
  inventory: [],
  essences: 2,
  discoveredBiomes: ['kingdom_of_dawn'],
  activeQuestId: 'q1_dawn_awakening',
  questProgress: { q1_dawn_awakening: 0 },
  completedQuests: [],
  totalBossesDefeated: 0,
  totalKills: 0,
  hpPotions: 3,
  mpPotions: 3,
  defeatedBosses: [],
  openedChests: [],
  unlockedTitles: ['Tân Binh Đại Lục'],
  activeTitle: 'Tân Binh Đại Lục',
};
