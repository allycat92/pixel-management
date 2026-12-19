// 탭 화면: 용병단, 의뢰(+파견 창), 지도, 세력, 접수대, 상점, 시설, 연대기, 일지
'use strict';

(() => {
  const { el, icon, uiIcon, renderRichText, itemIcon, facilityIcon, traitIcon, factionCrest, enemyEmblem, classEmblem, kingsRow, mini, chipFace, bonusText, signed, companyFlag, factionFlag, factionTag, condTags, mercCard, showK, refineButton, refineTip, contractReadyCompanies, brLines, capDeskHelp } = UI.h;
  const T = UI.tabs;
  // 전투 판정 모드에서만 쓴다: 전투 화면의 피해 숫자와 같은 눈금(×showK)으로 (표시 전용)
  const combatStats = ({ hp, atk, def }) => { const k = showK(); return `전투 체력 ${Math.round(hp * k)} · 공격 ${Math.round(atk * k)} · 방어 ${Math.round(def * k)}`; };
  const SECOND_COMPANY_HINT = '용병단을 하나 더 꾸려 대원을 나누면 한쪽이 출격 중일 때 다른 쪽이 의뢰를 맡을 수 있습니다.';

  // ───────── 용병단 ─────────
  function memberRow(m, c, needs) {
    const cap = Game.isCaptain(m), aide = !cap && c && Game.isAide(m, c);
    return el('button', { type: 'button', class: `mrow ${m.status} ${cap ? 'captain-row' : ''} ${aide ? 'aide-row' : ''}`,
      'data-need': needs.join(' '), 'data-fkey': `merc-${m.id}`, 'aria-label': `${m.name} 상세`, onclick: () => UI.openMerc(m.id) },
      mini(m.look),
      el('span', { class: 'grow' },
        el('span', { class: 'mname' }, cap ? el('span', { class: 'crown', title: '용병대장' }, uiIcon('crown', 14, '', '♛')) : null,
          aide ? el('span', { class: `aide-mark${Game.hasAideKit(m) ? '' : ' stand-in'}`, title: Game.hasAideKit(m) ? '부관 (부관 키트)' : '대리 부관 (자기 키트)' }, uiIcon('aide', 14, '', '◈')) : null, m.name,
          el('span', { class: 'lv', text: ` Lv. ${m.level}` + (Game.ageOf(m) == null ? '' : ` · ${Game.ageOf(m)}세`) }), m.hero ? el('span', { class: 'hero-mark', title: '특별 용병' }, uiIcon('star', 13, '', '★')) : null),
        el('span', { class: 'small muted' }, cap
          ? `${Game.className(m)} · 지휘 「${Game.leadOf(m).name}」${m.trait !== 'none' ? ` · ${TRAITS[m.trait].name}` : ''}`
          : `${aide ? (Game.hasAideKit(m) ? '부관 · ' : '대리 부관 · ') : ''}${Game.className(m)} (${m.legacy ? '후계자' : m.hcls ? `특별 · 이야기 ${Game.heroCh(m)}/${Game.heroStoryLength(m)}장` : UNIT_TIERS[Game.classTier(m)].name})${Game.state.unitRule === 2 && Game.unitGv(m) != null ? ` · 성장 ${Game.gvGrade(Game.unitGv(m))[0]}·${Game.unitGv(m)}` : Game.unitApt(m) ? ` · 자질 ${Game.unitApt(m)}` : ''}${Game.traitsOf(m).map((k) => ` · ${TRAITS[k].name}`).join('')}`)),
      el('span', { class: 'mtags' },
        Game.serviceWear(m) ? el('span', { class: 'tag tag-injured', text: '노화 −' + Game.serviceWear(m) + '%' }) : null,
        Game.apprenticeBonus(m, 'mission') ? el('span', { class: 'tag tag-promo', text: '지도 +' + Game.apprenticeBonus(m, 'mission') + '%' }) : null,
        m.status === 'injured' ? el('span', { class: 'tag tag-injured', text: Game.injuryBackDay(m) ? `부상 · ${Game.injuryBackDay(m)}일차 복귀` : `부상 ${Math.ceil(m.injury)}일` }) : null,   // L14: 상세·출격 창과 같은 복귀 예정일
        m.status === 'quest' ? el('span', { class: 'tag tag-quest', text: '출격' }) : null,
        needs.includes('promo') ? el('span', { class: 'tag tag-promo', text: Game.canMaster(m) ? '최상급 승급 가능' : '승급 가능' })
          : needs.includes('cap') ? el('span', { class: 'tag tag-promo', text: m.hcls ? '상한 — 이야기 필요' : '상한 도달' }) : null,
        ...condTags(m)));
  }

  function ownCompanyPanel(c, tasks) {
    const s = Game.state;
    const leader = Game.leader(c);
    const aide = Game.aideOf(c);
    const units = Game.unitsOf(c);
    const ms = [leader, aide, ...units].filter(Boolean);
    const battle = Game.battleMode();
    const lead = leader && Game.leadOf(leader);
    const leadText = lead && describeLead(lead, battle);
    const stats = battle && ms.reduce((sum, m) => {
      const sh = Stats.sheet(m);
      return { hp: sum.hp + sh.hp, atk: sum.atk + sh.atk, def: sum.def + sh.def };
    }, { hp: 0, atk: 0, def: 0 });
    const mi = c.missionId && s.missions.find((x) => x.id === c.missionId);
    return el('div', { class: 'company-panel', style: `--cc:${c.color}` },
      el('div', { class: 'company-head' },
        companyFlag(c, 3),
        el('div', { class: 'grow' },
          el('div', { class: 'cname', text: c.name }),
          Game.yearTurns?el('button',{class:'linkish small',text:Game.postName(Game.stationOf(c))+' · 배치 ›',onclick:()=>openPost(Game.stationOf(c),'move')}):null,
          el('div', { class: `small ${leader ? 'muted' : 'bad'}`, text: `${leader ? `대장 ${leader.name}(${Game.className(leader)})` : battle ? '대장 없음' : '대장 없음 (전투력 -15%)'} · 부관 ${aide ? `${aide.name}${Game.hasAideKit(aide) ? '' : '(대리)'}` : '없음'} · 대원 ${units.length}/${Game.unitSlots()} · 전적 ${c.wins}승 ${c.losses}패${battle ? '' : ` · 기본 전투력 ${ms.length ? Game.ownCompanyPower(c, ms, null) : 0}`}` }),
          battle && ms.length ? el('div', { class: 'small muted' }, el('b', { text: `전력 ${Game.companyStrength(c)}` }), ` · 단원 합계 · ${combatStats(stats)}`) : null,
          lead ? el('div', { class: 'small lead-line', title: leadText }, '지휘 ', el('b', { text: `「${lead.name}」` }), ` ${leadText}${Game.leadScale(leader) > 1 ? ' (×1.5)' : ''}`) : null,
          el('div', { class: 'cohesion', title: UI.h.glossTip('cohesion') }, el('span', { class: 'small muted', text: '결속도' }),   // Q79: 처음 나오는 자리에 용어 한 줄 (메뉴 「플레이 방법」 용어와 같은 글)
            el('div', { class: 'bar thin' }, el('div', { class: 'bar-fill f-cohesion', style: `width:${c.cohesion}%` })),
            el('span', { class: 'small', text: Math.round(c.cohesion) }))),   // Q99: 표시만 반올림
        el('div', { class: 'company-status' },
          mi ? el('span', { class: 'tag tag-quest', text: `출격 중 · ${Game.tripTime(Game.turnsLeft(mi))} 후 귀환` }) : el('span', { class: 'tag tag-idle', text: '대기' }),
          mi ? el('div', { class: 'small muted', text: mi.contract.title }) : null)),
      ms.length ? aideSlotLine(c, aide, units) : null,
      el('div', { class: 'members' }, ms.length ? ms.map((m) => memberRow(m, c, tasks.get(m).needs)) : el('div', { class: 'pad' },
        el('p', { class: 'muted small', text: '대장이 없어도 일반 단원 한 명을 배속하면 첫 출격을 할 수 있습니다.' }),
        el('div', { class: 'row-inline' },
          el('button', { class: 'btn small', text: '예비 단원 배속', 'data-fkey': `assign-reserve-${c.id}`, disabled: c.missionId ? 'disabled' : null,
            onclick: () => openCompanyAssignment(c, true) }),
          el('button', { class: 'btn small', text: '다른 부대에서 옮기기', 'data-fkey': `assign-transfer-${c.id}`, disabled: c.missionId ? 'disabled' : null,
            onclick: () => openCompanyAssignment(c, false) })))),
      el('div', { class: 'company-foot' },
        el('button', { class: 'btn small', text: '이름 변경', onclick: () => renameCompany(c) }),
        el('button', { class: 'btn small danger guard', text: '해산', disabled: c.missionId ? 'disabled' : null,
          onclick: () => UI.confirmBox(`「${c.name}」${josa(c.name, '을', '를')} 해산할까요? 단원들은 예비 인원이 됩니다.`, () => Game.disbandCompany(c.id)) })));
  }

  // 부관 칸 (5인 용병대): 특별 용병·세력 정예는 부관 키트(강화 기본기·특기), 일반 대원은 「대리 부관」(자기 키트). 같은 용병단 안에서 맡기거나 내린다
  function aideSlotLine(c, aide, units) {
    const busy = !!c.missionId;
    const pickAide = () => {
      const list = units.filter((m) => m.status !== 'quest');
      UI.openModal(el('div', {},
        el('h2', { text: `「${c.name}」 부관 맡기기` }),
        el('p', { class: 'muted small', text: '일반 단원은 먼저 대리 부관으로 싸울 수 있습니다. 5회 출격 후 단원 상세에서 정식 부관으로 임명하면 부관 키트를 씁니다. 같은 용병단 안이라 결속도는 떨어지지 않습니다.' }),
        list.length ? el('div', { class: 'list' }, list.map((m) => el('div', { class: 'row' }, mini(m.look),
          el('div', { class: 'grow' }, el('div', { text: `${m.name} Lv. ${m.level}` }),
            el('div', { class: 'small muted', text: `${Game.className(m)} · ${Game.hasAideKit(m) ? `부관 키트: ${Game.aideKitOf(m).map((b) => b.name).join(' · ')}${Game.aidePassiveOf(m) ? ` · ◇ ${Game.aidePassiveOf(m).name} (${Game.aidePassiveOf(m).role})` : ''}` : '대리 부관 (자기 키트)'}` })),
          el('button', { class: 'btn small guard', text: aide ? '맞바꾸기' : '부관으로', onclick: () => { Game.setAide(c.id, m.id); UI.closeModal(); } }))))
          : el('p', { class: 'muted small', text: '부관으로 세울 대원이 없습니다.' }),
        el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '닫기', onclick: UI.closeModal }))));
    };
    return el('div', { class: 'company-slots small pad' },
      aide ? el('span', { class: 'muted', text: `부관 ${aide.name} — ${Game.hasAideKit(aide) ? '부관 키트' : '대리 부관 (자기 키트)'} ` })
        : el('span', { class: 'slot-empty', text: '부관 칸 비어 있음 · 일반 단원도 5회 출격 후 정식 임명 가능' }), ' ',
      el('button', { class: 'btn small', text: aide ? '부관 바꾸기' : '부관 맡기기', 'data-fkey': `aide-${c.id}`, disabled: busy || !units.length ? 'disabled' : null, onclick: pickAide }),
      aide ? el('button', { class: 'btn small guard', text: '대원 칸으로', disabled: busy || units.length >= Game.unitSlots() ? 'disabled' : null,
        title: units.length >= Game.unitSlots() ? '대원 칸이 가득 찼습니다' : '', onclick: () => Game.setAide(c.id, null) }) : null);
  }

  function openCompanyAssignment(company, fromReserve) {
    const title = fromReserve ? '예비 단원 배속' : '다른 부대에서 옮기기';
    const candidates = fromReserve ? Game.reserve()
      : Game.ownCompanies().filter((c) => c.id !== company.id).flatMap((c) => Game.members(c));
    const rows = candidates.map((m) => {
      const source = fromReserve ? '예비 인원' : Game.company(m.companyId).name;
      const reason = (m.status === 'quest' ? '출격 중' : null) || Game.slotProblem(m, company);
      return el('div', { class: 'row' }, mini(m.look),
        el('div', { class: 'grow' }, el('div', { text: m.name }),
          el('div', { class: 'small muted', text: `${source} · ${Game.className(m)}${reason ? ` · ${reason}` : ''}` })),
        el('button', { class: 'btn small guard', text: fromReserve ? '배속' : '옮기기', disabled: reason ? 'disabled' : null,
          'aria-label': `${m.name} ${fromReserve ? '배속' : '옮기기'}`,
          onclick: () => { Game.assign(m.id, company.id); UI.closeModal(); } }));
    });
    UI.openModal(el('div', {},
      el('h2', { text: title }),
      el('p', { class: 'muted small', text: `받는 용병단 「${company.name}」` }),
      fromReserve ? null : el('p', { class: 'muted small', text: company.wins + company.losses > 0
        ? '용병단을 옮기면 양쪽 용병단의 결속도가 떨어집니다.'
        : '용병단을 옮기면 기존 용병단의 결속도가 떨어집니다.' }),
      rows.length ? el('div', { class: 'list' }, rows)
        : el('p', { class: 'muted small', text: fromReserve ? '예비 단원이 없습니다. 접수대 탭에서 대원을 고용할 수 있습니다.' : '다른 부대에 배속된 단원이 없습니다.' }),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '닫기', onclick: UI.closeModal }))));
  }

  // L22: Game.paydayTotal 은 청구액 (모자라면 떠나는 몫·다시 미룰 대장 주급까지 든 값) — 실제 차감(HUD 「정산 예정」 풀이, Game.paydayForecast)과 구별해 「전체 청구액」
  function companyBudget(id, cost) {
    const left = Game.state.gold - cost;
    const wages = Game.paydayTotal();
    return el('div', { id, class: `company-budget small ${left < wages ? 'warn' : 'muted'}`,
      text: `창설 뒤 금고 ${goldNum(left)}금 · 다음 정산(${Game.nextPaydayDay()}일차) 전체 청구액 ${goldNum(wages)}금` });
  }

  function openCompanyCreation() {
    const cost = Game.companyCost();
    UI.openModal(el('div', {},
      el('h2', { text: '용병단 창설' }),
      el('p', { text: `창설 비용 ${goldNum(cost)} 금화` }),
      companyBudget('company-budget-confirm', cost),
      el('div', { class: 'modal-actions' },
        el('button', { class: 'btn', text: '취소', onclick: UI.closeModal }),
        el('button', { class: 'btn primary guard', text: '창설', 'aria-describedby': 'company-budget-confirm',
          onclick: () => { if (Game.createCompany()) UI.closeModal(); } }))));
  }

  function renameCompany(c) {
    const input = el('input', { class: 'input', value: c.name, maxlength: 14 });
    UI.openModal(el('div', {},
      el('h2', { text: '용병단 이름 변경' }), input,
      el('div', { class: 'modal-actions' },
        el('button', { class: 'btn', text: '취소', onclick: UI.closeModal }),
        el('button', { class: 'btn primary guard', text: '변경', onclick: () => { Game.renameCompany(c.id, input.value.trim()); UI.closeModal(); } }))));
  }

  function extCompanyPanel(c, market) {
    const s = Game.state;
    const mi = c.missionId && s.missions.find((x) => x.id === c.missionId);
    const left = c.contractEnd - s.day;
    const battle = Game.battleMode();
    return el('div', { class: `company-panel ext ${market ? 'market' : ''}`, style: `--cc:${c.color}` },
      el('div', { class: 'company-head' },
        el('div', { class: 'portrait-wrap' }, UI.h.portrait(c.captain.look, 3)),
        el('div', { class: 'grow' },
          el('div', { class: 'cname' }, companyFlag(c, 1), ` ${c.name}`),
          el('div', { class: 'small muted', text: `단장 ${c.captain.name}${c.captain.cap ? `(${CAPTAIN_CLASSES[c.captain.cap].name})` : ""} · Lv. ${c.level} · ${c.size}/${c.maxSize}명${battle ? '' : ` · 기본 전투력 ${Game.extPower(c, null)}`}` }),
          battle ? el('div', { class: 'small muted', text: `단장 기본 · ${combatStats(Stats.generic(c.captain.look.cls, c.level, 'leader'))}` }) : null,
          el('div', { class: 'small' },
            el('span', { class: 'chip', text: `특기: ${QUEST_TYPES[c.specialty].name}` }), ' ',
            el('span', { class: 'chip', title: DISPOSITIONS[c.disposition].desc, text: `성향: ${DISPOSITIONS[c.disposition].name}` }), ' ',
            c.sympathy ? el('span', { class: 'chip' }, factionFlag(c.sympathy, 1), ` ${FACTIONS[c.sympathy].short} 동조`) : null),
          market ? null : el('div', { class: 'cohesion' }, el('span', { class: 'small muted', text: '충성도' }),
            el('div', { class: 'bar thin' }, el('div', { class: `bar-fill ${c.loyalty < 30 ? 'f-worst' : 'f-loyal'}`, style: `width:${c.loyalty}%` })),
            el('span', { class: 'small', text: c.loyalty }))),
        el('div', { class: 'company-status' },
          market ? null : mi ? el('span', { class: 'tag tag-quest', text: `출격 중 · ${Game.tripTime(Game.turnsLeft(mi))}` }) : el('span', { class: 'tag tag-idle', text: '대기' }),
          market ? null : el('div', { class: `small ${left <= 7 ? 'bad' : 'muted'}`, text: left > 0 ? `계약 ${left}일 남음` : '계약 만료' }))),
      el('div', { class: 'small muted pad', text: `보상 몫 ${c.share}% · 주간 유지비 ${goldNum(c.upkeep)}${market ? ` · 계약금 ${goldNum(c.signFee)}` : ''} · 전적 ${c.wins}승 ${c.losses}패` }),
      // COST: 유지비를 실제로 낼 정산일 (계약한 날 뒤 ~ 만료일, 4주 계약이면 4번 — Game.upkeepDays). 만료 뒤 출격 중이면 임무만 마치고 떠난다
      el('div', { class: 'small muted pad ext-upkeep', text: extUpkeepText(c, market) }),
      el('div', { class: 'company-foot' }, market
        ? extContractFoot(c)
        : [
          el('button', { class: 'btn small guard renew-btn', disabled: c.loyalty < 30 || s.gold < Game.renewCost(c) ? 'disabled' : null, 'aria-describedby': c.loyalty < 30 || s.gold < Game.renewCost(c) ? `renew-why-${c.id}` : null, onclick: () => Game.renewCompany(c.id) }, icon('coin'), ` ${goldNum(Game.renewCost(c))} 재계약 (+4주)`),
          // L13: 재계약이 막힌 까닭을 화면에 (Game.renewCompany 와 같은 조건: 충성도 30 · 금화)
          c.loyalty < 30 ? el('span', { class: 'small warn', id: `renew-why-${c.id}`, text: `충성도 30 이상 필요 (지금 ${c.loyalty})` })
            : s.gold < Game.renewCost(c) ? el('span', { class: 'small warn', id: `renew-why-${c.id}`, text: `금화 부족 (보유 ${goldNum(s.gold)})` }) : null,
          el('button', { class: 'btn small danger', text: '계약 해지', disabled: c.missionId ? 'disabled' : null,
            onclick: () => UI.confirmBox(`「${c.name}」${josa(c.name, '과', '와')}의 계약을 해지할까요? 계약금은 돌려받지 못합니다.`, () => {
              Game.releaseCompany(c.id, '계약 해지로 떠났습니다.');
              Game.save();
            }) }),
        ]));
  }

  // COST: 외부 용병단 유지비 일정 한 줄 — 시장은 지금 계약하면, 계약한 용병단은 남은 횟수와 마지막 정산일
  function extUpkeepText(c, market) {
    // 날짜는 다른 화면처럼 「N일차」 (COST 재검: 같은 카드의 「계약 20일 남음」과 헷갈리지 않게)
    if (market) { const d = Game.upkeepDaysIfSigned(); return `4주 계약 — 유지비 ${d.length}번 (${d.join('·')}일차 정산), 계약은 ${Game.state.day + Game.companyTerm()}일차까지`; }
    const d = Game.upkeepDays(c), end = c.contractEnd;
    if (Game.extExpired(c)) return c.missionId ? '계약 만료 — 지금 맡은 의뢰만 마치고 떠납니다 (유지비 없음, 새 출격 불가)' : '계약 만료 — 오늘 떠납니다';
    if (!d.length) return `남은 유지비 없음 — ${end}일차에 계약이 끝납니다`;
    return `남은 유지비 ${d.length}번 · 마지막 정산 ${d[d.length - 1]}일차 · ${end}일차에 계약 끝${c.missionId ? ' (그때 출격 중이면 맡은 의뢰만 마치고 떠남)' : ''}`;
  }

  // Q79: 외부 용병단 4주 계약 — 계약하면 다음 정산 예정 지출(Game.paydayTotal: 상단 「정산 예정」과 같은 값 + 이 용병단 유지비. 계약금은 지금 낸다)과 계약 뒤 보유 금화를 같은 자리에.
  // 계약 뒤 보유 < 예정 지출이면 한 번 더 누르게 한다 (단련 UI.h.refineButton 과 같은 두 번 누르기 — 막지는 않는다). Game.contractCompany 는 그대로
  // D51 A3: 계약 확인의 모자람 글 — 이 용병단을 계약한 뒤의 다음 정산을 HUD 「정산 예정」과 같은 셈(Game.paydayForecast, UI.h.forecastIf)으로 읽기만 한다.
  //  대장의 미룬 주급은 모자라면 먼저 다시 미루고 그 몫 때문에는 아무도 떠나지 않는다 (Game.capBackDefer) — 떠날 이름은 실제 셈의 이름 그대로
  function extShortText(c, gap, left) {
    const end = c.contractEnd, pays = c.paysLeft;
    const F = UI.h.forecastIf((st) => {
      c.contractEnd = st.day + Game.companyTerm(); c.paysLeft = EXT_TERM_DAYS / 7; st.companies.push(c);
      return () => { const i = st.companies.indexOf(c); if (i >= 0) st.companies.splice(i, 1); c.contractEnd = end; c.paysLeft = pays; if (end === undefined) delete c.contractEnd; if (pays === undefined) delete c.paysLeft; };
    }, left);
    const leave = UI.h.newLeavers({ staffLeave: [], extLeave: [], mercLeave: [] }, F);
    const ruin = F.bankrupt && !Game.paydayForecast(undefined, Game.state.gold).bankrupt;   // UIB2 (Q123 #1): 이 계약으로 정산 뒤 빚이 한도를 넘게 될 때만
    return [`전체 청구액까지 ${goldNum(gap)}금 부족 (지금 기준).`,
      F.reBackSum ? `대장 미룬 주급 ${goldNum(F.reBackSum)}금은 다시 미룹니다.` : null,
      // 검수 뒤: 이 셈은 금화 때문에 떠나는 이만 센다 (의욕 15 이하 이탈·계약 끝은 따로) — 「아무도 안 떠남」이라 하지 않는다
      leave.length ? `다음 정산에 떠날 수 있음: ${leave.join(' · ')}.` : '이대로면 금화가 모자라 떠나는 이는 없습니다.',
      F.capOwed.length ? `대장 ${F.capOwed.join('·')} 주급은 다음 정산으로 미룹니다.` : null,   // 검수 뒤: 상단 「정산 예정」 풍선과 같은 줄 (js/ui.js payFull)
      F.defer.length ? `주급을 다음 정산으로 미룸: ${F.defer.join(' · ')}.` : null,
      F.after < 0 ? `정산 뒤 금고 적자 ${goldNum(-F.after)}금.` : null,
      ruin ? '이 계약 뒤 다음 정산에서 빚이 한도를 넘어 파산합니다 (지금 기준).' : null].filter(Boolean).join(' ');
  }
  function extContractFoot(c) {
    const s = Game.state, due = Game.paydayTotal() + c.upkeep, left = s.gold - c.signFee, poor = s.gold < c.signFee, short = !poor && left < due;
    const id = `ext-pay-${c.id}`, label = [icon('coin'), ` ${goldNum(c.signFee)} 4주 계약`];
    const line = el('div', { class: `small ${short ? 'bad' : 'muted'}`, id: `${id}-line`, text: poor ? `계약금 ${goldNum(c.signFee)}금 — 보유 ${goldNum(s.gold)}금으로는 모자랍니다`
      : `계약하면 다음 정산(${Game.payWait()} 뒤) 전체 청구액 ${goldNum(due)}금 / 계약 뒤 금고 ${goldNum(left)}금 (지금 기준)` });   // L22: 청구액 (위 companyBudget 과 같은 말)
    let armed = false, armedAt = 0, note = null;
    const disarm = () => { armed = false; b.replaceChildren(...label); b.classList.remove('danger'); if (note) { note.remove(); note = null; } };
    const b = el('button', { class: 'btn primary small guard', type: 'button', 'aria-describedby': `${id}-line`, disabled: poor ? 'disabled' : null, onclick: () => {
      if (short && !armed) {
        armed = true; armedAt = performance.now();
        note = el('div', { class: 'ext-pay-warn small', role: 'status' },
          el('div', { class: 'bad', text: extShortText(c, due - left, left) }),
          el('div', { class: 'muted', text: '정산 전에 의뢰 보상이 들어오면 괜찮을 수 있습니다. 그래도 계약하려면 한 번 더 누르세요.' }),
          el('div', { class: 'row-inline' }, el('button', { class: 'btn small', type: 'button', text: '취소', onclick: disarm })));
        box.append(note);
        b.classList.add('danger');
        b.replaceChildren(icon('coin'), ` ${goldNum(c.signFee)} 내고 계약 — 한 번 더 누르기`);
        UI.h.armWait(b, 400);   // Q86: 두 번째 누름을 받기까지의 대기를 보인다
        return;
      }
      if (armed && performance.now() - armedAt < 400) return;   // 두 번 빠르게 누른 탭(더블 탭)으로 확인을 건너뛰지 않게
      Game.contractCompany(c.id);
    } }, ...label);
    const box = el('div', { class: 'ext-pay' }, b, line);
    return box;
  }
  // D48: 연회 단추의 풀이와, 지금 참석자 모두가 이미 상한(의욕 100·피로 0·관계 끝)이라 바뀌는 것이 없을 때의 한 줄 (Game.feastNoEffect — 막지 않는다)
  // D51 B1: 의욕 +15 는 기본량 (Game.changeMorale — 특성 배율·반올림·100 상한), 피로는 15 를 빼고 0 에서 멈춘다 (Game.feast)
  const FEAST_TIP = '길드에 있는 단원 의욕 기본 +15(특성에 따라 다름), 피로 최대 15 회복, 서로 친밀도 +4';
  const FEAST_IDLE = '지금 참석자에게는 효과 없음';
  const feastIdle = () => !Game.feastBlock() && Game.feastNoEffect();
  const feastTitle = () => FEAST_TIP + (Game.yearTurns ? ' (연 1회)' : ' (주 1회)') +
    (feastIdle() ? `\n${FEAST_IDLE} (참석자 모두 의욕 100·피로 0·서로 친밀도 최고)` : '');
  const feastIdleNote = () => (feastIdle() ? el('span', { class: 'small muted feast-idle', text: FEAST_IDLE }) : null);

  let mgmtFilter = null;
  function overviewRow(attrs, ...children) {
    const row = el('div', attrs, ...children);
    const update = () => row.classList.toggle('at-end', row.scrollLeft + row.clientWidth >= row.scrollWidth - 2);
    row.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(row);
    new MutationObserver(update).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    return row;
  }

  function overviewButton(text, onclick, attrs = {}) {
    return el('button', { type: 'button', class: 'btn small guard', text, onclick, ...attrs });
  }

  function memberNeeds(m, stock) {
    const needs = [];
    if (m.status !== 'quest' && (Game.canPromote(m) || Game.canMaster(m))) needs.push('promo');
    else if (!m.legacy && !Game.isCaptain(m) && Game.atCap(m) && (m.hcls ? Game.heroNextCap(m) : Game.classTier(m) < 2)) needs.push('cap');
    const slots = ['weapon', 'armor', 'trinket'].filter(k => !m.equip?.[k] && stock.has(k)).length;
    if (slots) needs.push('gear');
    if (m.fatigue >= 80) needs.push('tired');
    if (m.status === 'injured') needs.push('injured');
    return { needs, slots };
  }

  function managementBar(root, grid, reserve, tasks) {
    const counts = { promo: 0, cap: 0, gear: 0, tired: 0, injured: 0 };
    const rows = [...root.querySelectorAll('.mrow')];
    for (const { needs, slots } of tasks.values()) {
      for (const k of needs) counts[k] += k === 'gear' ? slots : 1;
    }
    const bar = overviewRow({ class: 'overview-row mgmt-todo', role: 'group', 'aria-label': '할 일' });
    const reset = overviewButton('모두 보기', () => apply(null));
    function apply(key) {
      mgmtFilter = key;
      for (const btn of bar.querySelectorAll('[data-filter]')) btn.setAttribute('aria-pressed', String(btn.dataset.filter === key));
      for (const row of rows) row.classList.toggle('need-dim', !!key && !row.dataset.need.split(' ').includes(key));
      for (const panel of grid.children) panel.classList.toggle('no-hit', !!key && !panel.querySelector('.mrow:not(.need-dim)'));
      reset.hidden = !key;
    }
    const labels = { promo: '승급 가능', cap: '상한 도달', gear: '빈 장비 칸', tired: '탈진', injured: '부상' };
    for (const [k, n] of Object.entries(counts)) {
      if (n) bar.append(overviewButton(labels[k] + ' ' + n, () => apply(mgmtFilter === k ? null : k), { 'data-filter': k }));
      if (k === 'gear') bar.append(UI.bulkEquipButton());
    }
    const empty = Object.keys(FACILITIES).filter(k => Game.staffSeatLine(k)?.kind === 'empty').length;
    if (empty) bar.append(overviewButton('스태프 빈 자리 ' + empty, () => jumpTab('facilities', ['.staff-seat.seat-empty'])));
    if (reserve.length) bar.append(overviewButton('예비 ' + reserve.length, () => root.querySelector('#reserve-head').scrollIntoView({ block: 'center' })));
    apply(counts[mgmtFilter] ? mgmtFilter : null);
    if (bar.childElementCount) {
      bar.append(reset);
      root.querySelector('.panel-head').after(bar);
    }
  }

  const introKey = 'pixel-guild-intro-v1';
  let introDismissed = false;
  function introChecklist(root, s, own) {
    if (s.day > 15 || introDismissed) return;
    try { if (localStorage.getItem(introKey)) return; } catch { /* Storage is optional. */ }
    const assigned = own.flatMap(c => Game.members(c)).filter(m => !Game.isCaptain(m)).length;
    const steps = [
      ['첫 대장 고르기', !Game.needsStarter(), 'recruit', ['.cap-fold', '.cap-roster']],
      ['단원을 용병단에 배속', assigned >= 2, 'companies', ['.company-grid']],
      ['첫 출격', s.stats.completed + s.stats.failed > 0 || s.missions.length > 0, 'contracts', ['.quest-card']],
      ['첫 정산 넘기기', s.day > 1, 'companies', ['#panel .panel-head']],
      ['시설 하나 증축', Object.values(s.facilities).some(level => level > 0), 'facilities', []],
    ];
    const done = steps.filter(([, checked]) => checked).length;
    if (done === steps.length) return;
    const card = el('section', { class: 'intro-checklist' },
      el('details', { open: s.day === 1 },
        el('summary', { text: '처음 할 일 ' + done + '/' + steps.length }),
        steps.map(([label, checked, tab, targets]) => el('button', {
          type: 'button', class: checked ? 'linkish good' : 'linkish',
          text: (checked ? '✓ ' : '○ ') + label + ' ▸',
          'aria-label': (checked ? '완료 ' : '미완료 ') + label,
          onclick: () => jumpTab(tab, targets),
        }))),
      el('button', { type: 'button', class: 'btn small', text: '닫기', 'aria-label': '처음 할 일 닫기', onclick: () => {
        introDismissed = true;
        try { localStorage.setItem(introKey, '1'); } catch { /* Dismiss for this page. */ }
        card.remove();
      } }));
    root.querySelector('.panel-head').after(card);
  }

  function tutorLine() {
    const tutors = Game.retiredTutors();
    const plan=Game.tutorPlan(tutors);
    if(plan)return el('p',{class:'small good',text:'은퇴 사범 · '+tutors.map(a=>a.name+' Lv.'+(a.level||'?')).join(', ')+
      ' · 새 일반 단원은 Lv.'+plan.target+'까지 레벨 차이 1당 의뢰·훈련 경험치 +'+plan.rate+'% (최대 +300%). 연말 대기 시 개인 지도로 남은 차이의 ¼만큼 성장합니다(올림, 최대 4레벨, 승급 필요).'});
    return tutors.length ? el('p', { class: 'small good', text: '은퇴 사범 · ' + tutors.map(a => a.name).join(', ')
      + ' · 신규 일반 단원은 '+Game.tutorTerms().years+'년간 의뢰·훈련 경험치 +' + tutors.length * Game.tutorTerms().pct + '%' }) : null;
  }

  const foldState = new Set();
  function ledgerFold(key,label) {
    const d=el('details',{class:'ledger-fold',open:foldState.has(key)},
      el('summary',{'data-fkey':'fold-'+key,text:label}));
    d.addEventListener('toggle',()=>{
      if(d.isConnected) d.open ? foldState.add(key) : foldState.delete(key);
    });
    return d;
  }

  function directorOffice(root,s){
    const d=Game.director(),panel=ledgerFold('director','단장 집무실 · '+(d?d.generation+'대 '+d.name+' · '+(d.orderYear===s.day?'지시 완료':'지시 가능'):'출신 선택'));
    root.append(panel);
    const note=text=>el('div',{class:'small muted',text});
    const btn=(text,onclick,disabled=false)=>el('button',{class:'btn small',text,onclick,disabled});
    if(!d){
      const form=UI.directorForm();
      panel.append(form.node,btn('단장 취임',()=>{if(form.apply())Game.saveManagement();}));
      return;
    }
    const body=el('div',{class:'director-office'});
    panel.append(body);
    const skillText=stats=>Object.entries(stats).map(([k,v])=>Game.directorSkills[k][0]+' '+v).join(' · ');
    const nextGrade=Game.directorGrades.find(g=>g.years>d.years);
    const face=d.look.cap||d.heroKey?UI.h.artPortrait(Art.idOf.merc({cap:d.look.cap,hero:d.heroKey}),d.look):UI.h.portrait(d.look,3);
    const effects={
      command:'다부대 명령 수용 +'+Game.directorBoost('command',5)+'%p',
      finance:'지부 관리비 −'+Game.directorBoost('finance',8)+'%',
      speech:'평판 획득 +'+Game.directorBoost('speech',10)+'%',
      eye:'신규 지원자 등급 폭 −'+Math.floor(d.skills.eye/25)+' · 공개 특성 +'+Math.floor(d.skills.eye/40),
      trust:'사기 손실 −'+Game.directorBoost('trust',10)+'% · 면담 +'+Game.directorBoost('trust',10)+'%',
      supply:'원정비·보급비 −'+Game.directorBoost('supply',8)+'%'
    };
    body.append(el('div',{class:'row'},face,
      el('div',{class:'grow'},el('b',{text:d.name+' · '+(s.day-d.born)+'세'}),
        note((d.route||'창립')+' · '+Game.directorOrigins[d.origin][0]+' · '+d.since+'년 취임'),
        note('개인 특성 '+d.traits.length+'/3 · '+(d.traits.map(k=>Game.directorTraits[k][0]).join(' · ')||'경력에 따라 획득')))),
      el('b',{text:d.grade+'등급 · 인정 경력 '+d.years+'년 · '+(nextGrade?(nextGrade.years-d.years)+'년 후 '+nextGrade.name+'등급':'최고 등급')}),
      note('50세부터 노화 · 현재 −'+d.wear+'% (최대 50%) · 등급과 전승 경력은 유지됩니다.'),
      el('div',{class:'director-grid'},Game.directorPaths[d.origin].map(k=>{
        const [label,effect]=Game.directorSkills[k];
        return el('div',{},el('b',{text:label+' '+d.skills[k]}),el('progress',{max:100,value:d.skills[k]}),note(effects[k]),note('최대 · '+effect));
      })),
      el('details',{},el('summary',{text:'등급별 기본 능력 · 노화 적용 전'}),
        Game.directorGrades.map(g=>el('p',{class:g.name===d.grade?'small good':'small',
          text:g.name+' · '+g.years+'년부터 · '+skillText(Game.directorProfile(d.origin,g.years,30).skills)}))),
      el('details',{},el('summary',{text:'특성 획득 기록과 조건'}),
        Object.entries(Game.directorTraits).map(([k,[title,condition,effect]])=>
          el('p',{class:d.traits.includes(k)?'small good':'small',text:title+' · '+(d.traits.includes(k)?'보유':condition+' (현재 '+(d.counts[k]||0)+')')+' · '+effect}))));
    const actions=el('details',{},el('summary',{text:'단장 지시 · 연 1회'}));
    body.append(actions);
    for(const [k,[title,cost,desc]] of Object.entries(Game.directorOrders)){
      const targets=k==='envoy'?FACTION_KEYS.filter(f=>Game.standingAfter(f,5,false)>Game.standing(f)).map(f=>[f,FACTIONS[f].name]):
        k==='reinforce'?Game.supplyLines().filter(l=>l.paid&&s.provinces[l.p].control<100).map(l=>[l.p,PROVINCES[l.p].name]):[];
      const pick=targets.length?el('select',{'aria-label':title+' 대상'},targets.map(([value,text])=>el('option',{value,text}))):null;
      const block=Game.directorOrderBlock(k,targets[0]?.[0]);
      actions.append(el('div',{class:'row'},el('div',{class:'grow'},el('b',{text:title+' · '+cost+'금'}),note(desc),block?note(block):null),
        pick,btn('지시',()=>Game.directorOrder(k,pick?.value),!!block)));
    }
    const years=Math.max(0,d.since+10-s.day);
    const succession=el('details',{},el('summary',{text:'후계자 · '+(years?years+'년 후 승계 가능':'승계 가능')}),
      note('재임 10년 후부터 직접 승계합니다. 현역 대장은 18세부터 교육하고 35세부터 은퇴 후 승계합니다. 내부 후보는 69세까지, 가문 후보는 60세에 교체됩니다.'),
      note('지정하면 매년 결산 때 무료로 1년씩 교육합니다. 출격 중인 후보는 그해 교육을 쉽니다. 3년부터 교육 유형이 적용되고 최대 6년까지 취임 경력에 더합니다.'),
      note('첫 수업 후 교육 유형이 고정됩니다. 다른 후보를 지정해도 각자 배운 기간은 남습니다. 전승은 역대 최고 경력의 20%, 가문은 선대 35%, 내부는 선대 10%와 개인 경력을 더합니다. 경력 계산은 최대 28년 기준입니다.'));
    body.append(succession);
    const candidates=Game.directorCandidates();
    const chosen=candidates.find(x=>x.id===d.heir);
    const select=el('select',{'aria-label':'승계 후보'},candidates.map(c=>el('option',{value:c.id,selected:c.id===d.heir,
      text:c.route+' · '+c.name+' · '+c.age+'세'})));
    const preview=el('div');
    function show(){
      const c=Game.directorSuccessor(select.value||candidates[0].id);
      preview.replaceChildren();
      if(!c)return;
      const current=d.heir===c.id;
      const course=d.lessons[c.id],track=course?.origin||c.origin;
      const program=el('select',{'aria-label':'후계자 교육 유형',disabled:c.trained>0||c.away},
        Object.entries(Game.directorOrigins).map(([key,[label,skill]])=>el('option',{value:key,selected:key===track,text:label+' · '+Game.directorSkills[skill][0]})));
      const assign=btn(current?(c.trained===6?'수료':c.away?'교육 일시 중지':'교육 중'):'후계자 지정',()=>Game.nameDirectorHeir(c.id,program.value),current||c.away);
      program.addEventListener('change',()=>{
        assign.disabled=current&&program.value===track;
        assign.textContent=assign.disabled?'교육 중':current?'교육 변경':'후계자 지정';
      });
      preview.append(note('교육 '+c.trained+'/6년'+(c.away?' · 출격 중':c.trained===6?' · 수료':'')+
        (c.level?' · Lv.'+c.level+' · 출격 '+c.quests+'회':'')+(c.specialty?' · '+TRAITS[c.specialty].name:'')),
        el('div',{class:'row-inline'},program,assign),
        note('현재 기준 · '+Game.directorOrigins[c.origin][0]+' '+c.grade+'등급 · 노화 −'+c.wear+'%'),
        note('전승 '+c.institution+'년 + 개인 '+c.personal+'년 + 교육 '+c.trained+'년'),
        note('취임 예상 · '+skillText(c.skills)));
      if(c.trained<6){
        const finish=el('div',{class:'small muted'});
        const graduation=()=>{
          const origin=program.value||track,age=c.age+6-c.trained;
          const projected=Game.directorProfile(origin,c.institution+c.personal+6,age);
          finish.textContent=age>69?'수료 전에 내부 승계 가능 연령을 넘깁니다.':
            '현 경력 기준 수료 시 · '+Game.directorOrigins[origin][0]+' '+projected.grade+'등급 · '+age+'세 · '+skillText(projected.skills);
        };
        program.addEventListener('change',graduation);
        graduation();preview.append(finish);
      }
      if(c.route==='은퇴자')preview.append(note('단장 취임과 함께 기존 은퇴 직책을 내려놓습니다.'));
      if(c.route==='현역 대장')preview.append(el('p',{class:'small warn',text:(c.company||'예비 명단')+'에서 은퇴하며 장비는 창고로 돌아옵니다.'}));
      if(c.block)preview.append(note(c.block));
      preview.append(btn('승계 확정',()=>UI.confirmBox(c.name+'에게 단장직을 넘깁니다. '+(c.route==='현역 대장'?'현역 대장직에서 은퇴합니다. ':'')+'진행할까요?',()=>Game.handoverDirector(c.id)),!current||!!years||!!c.block||c.age<20));
    }
    select.addEventListener('change',show);
    succession.append(note('지정 후보 · '+(chosen?.name||(d.heir?'현재 승계 불가':'미지정'))),select,preview);
    show();
    body.append(el('details',{},el('summary',{text:'역대 단장과 경력'}),
      note('누적 전승 경력 · '+d.institution+'년'),
      d.history.map(h=>note(h.since+'~'+h.end+'년 · '+h.name+(h.grade?' · '+h.grade+'등급':'')+' · '+skillText(h.skills))),
      s.ledger.entries.filter(e=>e.kind==='단장').slice(0,10).map(e=>note(e.year+'년 · '+e.text))));
  }

  function sagaOffice(root,s){
    const q=Game.saga(),active=s.mercs.filter(m=>m.journey?.vow);
    const panel=ledgerFold('saga','용병단 연대기 · 서약 '+active.length+' · 편지 '+q.letters.length+' · 유실 '+q.lost.length);
    root.append(panel);
    const note=text=>el('div',{class:'small muted',text});
    const btn=(text,onclick,disabled=false)=>el('button',{class:'btn small',text,onclick,disabled});
    const row=(text,...parts)=>el('div',{class:'career-book'},el('strong',{text}),...parts);
    const section=title=>{const d=ledgerFold('saga-'+title,title);panel.append(d);return d;};
    const region=p=>PROVINCES[p].name;
    const requests=Game.sagaRequests();
    if(requests.length){
      panel.append(note(q.posted===s.day?'올해 의뢰 요청 완료 · 의뢰 게시판에서 확인':'연 1회 지역 의뢰 요청 · 관련 단원이 직접 참가해야 개인 서약이 진행됩니다.'));
      for(const r of requests)panel.append(btn(r.label+' · '+region(r.p)+' '+QUEST_TYPES[r.type].name+(Game.provinceOpen(r.p)?' 요청':' · 지역 미개방'),
        ()=>Game.requestSaga(r.p,r.type),q.posted===s.day||!Game.provinceOpen(r.p)));
    }
    const book=section('단원의 서약');
    for(const m of s.mercs){
      const x=s.mercs.find(x=>x.id===m.journey?.partner&&x.journey?.partner===m.id&&x.id>m.id);
      if(x)book.append(btn(m.name+' · '+x.name+' 동반 은퇴',()=>UI.confirmBox('두 전우가 함께 은퇴합니다. 진행할까요?',()=>Game.retirePair(m.id,x.id)),
        !!Game.retirementBlock(m)||!!Game.retirementBlock(x)||s.mercs.length<Stats.KN.GUILD_FLOOR+2));
    }
    book.append(note('대기 중인 단원의 서약을 정하고 조건에 맞는 의뢰에 출격하세요. 첫 승리 후 결말을 선택합니다. 복구는 해당 지역 복구 2, 무훈은 공격 +2% (중복 불가), 공통으로 사기 +12.'));
    const people=section('새 서약 선택');
    for(const m of [...active,...s.mercs.filter(m=>!m.journey?.vow&&Game.isOrdinaryUnit(m))]){
      const b=Game.sagaBio(m),v=m.journey.vow;
      const label=m.name+' · '+(Game.company(m.companyId)?.name||'예비')+' · '+region(b.p)+' '+b.info[0];
      if(v){
        const a=Game.vows[v.key];
        book.append(row(label,note(Game.vowText(v)),v.stage?note(Game.vowScenes[v.key][0]):null,el('div',{class:'row-inline'},
          v.stage===1?[2,4].map(n=>btn((n===2?'복구':'무훈')+' · '+a[n]+' / '+Game.taskText(a[n+1],v.p),
            ()=>Game.chooseVow(m.id,v.key,n),m.status!=='idle')):null,
          btn('서약 중단',()=>UI.confirmBox('진행한 서약을 중단할까요?',()=>Game.chooseVow(m.id,'cancel')),m.status!=='idle'))));
      }else{
        const opts=Game.vowOptions(m);
        if(opts.length)people.append(row(label,note(b.info[1]),el('div',{class:'row-inline'},
          opts.map(x=>btn(Game.vowText({...x,stage:0}),()=>Game.chooseVow(m.id,x.key))))));
      }
    }
    const mail=section('은퇴자의 편지');
    mail.append(note('은퇴 후 이듬해부터 도착합니다. 수락 후 두 의뢰에서 순서대로 승리하세요. 자녀나 평생의 전우가 마지막 출격에 참여하면 사기 +15.'));
    for(const x of q.letters){
      const a=Game.alumniPaths[x.key];
      mail.append(row(a[0]+' '+x.name+' · '+x.until+'년까지',note([1,2].map(i=>(i<x.stage?'✓ ':'')+Game.taskText(a[i],x.p)).join(' → ')),note(a[3]),
        x.accepted?note('수락함 · '+x.stage+'/2 진행 중'):btn('답장 보내기',()=>Game.acceptLetter(x.id))));
    }
    const rival=section('독립과 경비권'),b=q.bid;
    rival.append(note('35~57세 대장의 사기가 50 미만이고 같은 부대에 함께 떠날 친구가 있으면 독립을 허가할 수 있습니다.'));
    for(const m of s.mercs){
      const x=Game.breakaway(m);
      if(x)rival.append(row(m.name+' · '+x.name,btn('독립 허가',()=>UI.confirmBox(m.name+' 은퇴와 '+x.name+' 퇴단 후 독립단을 창단합니다. 허가할까요?',()=>Game.grantBanner(m.id,x.id)))));
    }
    if(b)rival.append(row(b.team+' · '+(b.crisis?'재앙 세력전':region(b.p))+' · 올해 안에 승리',
      note('공동 경비 35금 · 해당 전투 체력 +5%, 성공 시 2년 협정과 지역 복구, 실패 시 우호 -1'),
      !b.crisis?note('경쟁 승리 시 65금과 상대 전력 -1, 우호 -1. 방치하면 상대가 경비권을 독점합니다.'):null,
      b.done?note('완료'):b.action?note(b.action==='joint'?'공동 경비 중':'수주 경쟁 중'):
        el('div',{class:'row-inline'},btn('공동 경비',()=>Game.bidAction('joint'),s.gold<35),!b.crisis?btn('수주 경쟁',()=>Game.bidAction('contest')):null)));
    const arm=section('전설 장비와 유품');
    arm.append(note('일반 명품·전설·전승 장비는 전사 시 1점까지 유실됩니다. 전장에서 승리할 때마다 한 점씩 회수합니다. 착용한 전설의 같은 효과는 중첩되지 않습니다.'));
    for(const [title,desc] of Object.values(Game.legendKinds))arm.append(note(title+' · '+desc));
    for(const x of q.lost)arm.append(row(x.it.name,note(x.name+' · '+x.year+'년 · '+(x.scouted?'아무 지역':region(x.p))+' 승리로 회수'),
      !x.scouted?btn('수색대 고용 · 지역 제한 해제 50금',()=>Game.scoutRelic(x.it.id),s.gold<50):null));
    for(const it of s.inventory.filter(it=>it.deeds?.legend)){
      arm.append(row(it.name,note(Game.deedsText(it)),el('div',{class:'row-inline'},['lord','rival'].map(who=>{
        const o=Game.relicOffer(it,who);
        return o?btn(o.name+' · '+o.price+'금',()=>UI.confirmBox(it.name+' 판매 후 회수할 수 없습니다.'+(o.t?' 경쟁단의 장비가 강화됩니다.':'')+' 판매할까요?',()=>Game.sellLegend(it.id,who,o.name,o.price))):null;
      }))));
    }
    for(const x of q.sales)arm.append(note(x.year+'년 '+x.line+' · '+x.history));
    const laws=section('용병단 전통');
    laws.append(note('연 1회 제정 · 두 가지까지 유지 · 단장 승계 때마다 효과 +1%p (최대 4%). 폐지 후 다시 채택하면 2%부터 시작합니다.'));
    for(const [key,[label,task,need,effect]] of Object.entries(Game.laws)){
      const law=q.laws.find(x=>x.key===key),n=q.marks[key]||0;
      laws.append(row(label+' · '+effect+' +'+(law?law.rank+1:2)+'%',note(task+' · '+n+'/'+need),
        law?note(law.year+'년 '+law.founder+' 제정 · '+law.rank+'단계'):n>=need?
        el('div',{class:'row-inline'},q.laws.length<2?btn('제정',()=>Game.adoptLaw(key),q.last===s.day):
          q.laws.map(x=>btn(Game.laws[x.key][0]+' 대신 제정',()=>UI.confirmBox('기존 전통의 계승 단계를 잃습니다. 교체할까요?',()=>Game.adoptLaw(key,x.key)),q.last===s.day))):null));
    }
    for(const text of q.history)laws.append(note(text));
  }

  T.companies = (root) => {
    const s = Game.state;
    const own = Game.ownCompanies(), ext = Game.extCompanies(), reserve = Game.reserve();
    // L13: 열 수 없으면 까닭을 단추 옆에 (Game.feastBlock — 연회와 같은 조건. 쿨다운은 단추 글에 남은 날)
    const feastNo = Game.feastBlock();
    const feast = el('button', { class: 'btn small guard', disabled: feastNo ? 'disabled' : null, 'aria-describedby': feastNo && Game.feastReady() ? 'feast-why' : null,
      title: feastTitle(), onclick: () => Game.feast() },
    Game.feastReady() ? `연회 열기 (${Game.feastCost()})` : Game.yearTurns ? '연회 (내년)' : `연회 (${7 - (s.day - s.lastFeast)}일 후)`);
    const feastWhy = feastNo && Game.feastReady() ? el('span', { class: 'small warn', id: 'feast-why', text: feastNo.replace(/^연회에 /, '').replace(/\.$/, '') }) : feastIdleNote();
    const hasRoom = own.length < Game.maxCompanies(), cost = Game.companyCost();
    const create = el('button', { class: 'btn small primary', disabled: !hasRoom || s.gold < cost ? 'disabled' : null,
      title: hasRoom ? '' : '사무실을 증축하면 더 만들 수 있습니다',
      'data-fkey': 'create-company', 'aria-describedby': hasRoom ? 'company-budget' : null, onclick: openCompanyCreation },
    `용병단 창설 (${cost})`);
    root.append(el('div', { class: 'panel-head' },
      el('h2', { text: `직속 용병단 (${own.length}/${Game.maxCompanies()})` }),
      el('div', { class: 'row-inline' },
        el('span', { class: 'muted small', text: `침상 ${Game.bedsUsed()}/${Game.capacity()} · 주급 ${goldNum(Game.weeklyWageTotal())}${Game.staffOn() && Game.staffWageTotal() ? ` + 스태프 ${goldNum(Game.staffWageTotal())}` : ''}${Game.backPayTotal() ? ` (+미룬 주급 ${goldNum(Game.backPayTotal())})` : ''} · 유지비 ${goldNum(Game.paydayUpkeepTotal())} · 약초 ${s.herbs}` }),
        feast, feastWhy, create,
        Array.isArray(s.alumni) && s.alumni.length ? el('button', { class: 'btn small', text: '은퇴·전사 명부 (' + s.alumni.length + ')',
          onclick: () => UI.openModal(el('div', {},
            el('h2', { text: '은퇴·전사 명부' }),
            tutorLine(),
            s.alumni.slice().reverse().map((m) => UI.h.careerBook(m, true)),
            el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '닫기', onclick: UI.closeModal })))) }) : null),
      hasRoom ? companyBudget('company-budget', cost) : null));
    if(Game.yearTurns&&s.ledger){directorOffice(root,s);sagaOffice(root,s);}
    const policyStart=root.lastElementChild;
    GuildChapters.eraPanel(root,'companies');
    guildDecisions(root);
    if (Game.yearTurns && s.ledger) {
      GuildChapters.schools(root,s.ledger);
      GuildChapters.rivals(root);
    }
    rivalStandings(root);
    const council=ledgerFold('council','길드 방침 · 사범 · 경쟁단');
    while(policyStart.nextElementSibling) council.append(policyStart.nextElementSibling);
    if(council.childElementCount>1) root.append(council);
    // 용병단이 하나뿐이고 더 만들 수 있으면 한 줄 안내 (주인 결정 7)
    if (own.length === 1 && hasRoom) root.append(el('p', { class: 'small muted', text: SECOND_COMPANY_HINT }));
    const exam = examBox();   // UIB2 (Q123 #2): 다음 등급의 승급 심사 — 바로 아래 용병단 칸이 바로가기
    if (exam) root.append(exam);
    const grid = el('div', { class: 'company-grid' });
    const stock = new Set(s.inventory.map(it => it.slot));
    const tasks = new Map(s.mercs.map(m => [m, memberNeeds(m, stock)]));
    if(Game.yearTurns && own.length>5){
      const select=el('select',{'aria-label':'주둔지별 용병단 보기'},
        el('option',{value:'',text:'모든 주둔지'}),
        ...Array.from(new Set(own.map(c=>Game.stationOf(c)))).map(p=>el('option',{value:p,text:Game.postName(p)})));
      select.onchange=()=>own.forEach((c,i)=>{grid.children[i].hidden=!!select.value&&Game.stationOf(c)!==select.value;});
      root.append(select);
    }
    own.forEach((c) => grid.append(ownCompanyPanel(c, tasks)));
    root.append(grid);

    root.append(el('h2', { class: 'mt', id: 'reserve-head', text: `예비 인원 (${reserve.length})` }));   // Q67: 고용 안내 「용병단 탭에서 배속 ▶」이 여기로
    root.append(reserve.length
      ? el('div', { class: 'members reserve' }, reserve.map((m) => el('div', { class: 'reserve-item' }, memberRow(m, null, tasks.get(m).needs),
        el('button', { class: 'btn small guard', text: '배속', disabled: m.status === 'quest' ? 'disabled' : null,
          onclick: (e) => { e.stopPropagation(); quickAssign(m); } }))))
      : el('p', { class: 'muted small', text: '접수대 탭에서 고용한 단원은 여기서 대기합니다. 용병단에 배속해야 출격할 수 있습니다.' }));

    managementBar(root, grid, reserve, tasks);
    introChecklist(root, s, own);
    root.append(el('h2', { class: 'mt', text: `외부 계약 용병단 (${ext.length})` }));
    root.append(ext.length ? el('div', { class: 'company-grid' }, ext.map((c) => extCompanyPanel(c))) :
      el('p', { class: 'muted small', text: Game.marketFac() === 'barracks' ? '시설 탭 사무실의 용병단 시장에서 외부 용병단과 계약할 수 있습니다.' : '길드 접수대의 용병단 시장에서 외부 용병단과 계약할 수 있습니다.' }));
  };

  // Q113-1: 예비 인원 「배속」은 후보 수와 상관없이 늘 같은 배속 선택 창(UI.openTransfer — 단원 상세 「이동」과 같은 창)을 연다.
  // 전에는 후보가 하나면 누르자마자 배속되고, 여럿이면 단원 상세를 열어 「이동」을 한 번 더 눌러야 했다. 이제 창에서 용병단·자리를 골라 한 번 누르면 확정
  function quickAssign(m) { UI.openTransfer(m.id); }

  // ───────── 의뢰 ─────────
  // 결전의 판돈: 패권국 수도는 지금 장악도가 40 초과면 이기거나(공략) 져도(방어) 장악도만 -40 (실제 판정과 같은 규칙)
  function campaignStakes(c) {
    const name = PROVINCES[c.province].name;
    const attack = c.campaign.side === 'attack';
    const [verb, fall] = attack ? ['승리 시', '점령'] : ['패배 시', '함락'];
    const gainer = attack ? c.issuer : c.target;
    // 세계 2: 영지 상한에 닿은 재해는 이겨도 넘겨받지 못하고 장악도만 깎는다 (scourgeHeld, Q47 — 최대 40, 최소 1 로 버틴다: 지금 값으로 적는다, Q49)
    if (Game.scourgeFull && Game.scourgeFull(gainer)) {
      const cur = Game.state.provinces[c.province].control, after = Math.max(1, cur - CAPITAL_FALL_AT);
      return `${verb} ${name} 유지 · 장악도 ${cur === after ? '변화 없음' : `${cur} → ${after}`} (재해는 영지를 ${Game.regionalLimit()}곳까지만 차지)`;
    }
    if (Game.capitalHolds(c.province, gainer)) return `${verb} ${name} 장악도 -${CAPITAL_FALL_AT} · 수도 유지 (${Game.capitalFallAt(c.province)} 이하에서 ${fall})`;   // 세계 2 명소: 맹약의 불을 쥔 왕도는 30
    return `${verb} ${name} ${fall}`;
  }
  function effectPreview(c) {
    if(c.worldJob)return null;
    if(c.invasion||c.sealTask)return el('div',{class:'small warn',text:c.invasion?'다음 봄 귀환 · 직속 대장 필수 · 방위 성공 수에 따라 장악도 변화':'단계별 연 1회 · 성공 시 다음 단계 해금'});
    if(c.feudId)return el('div',{class:'chips'},el('span',{class:'chip warn',
      text:'승리 시 '+c.house+' 관할 · 패배 시 상대 귀족 관할 · 왕국 평판 유지'}));
    if (c.operation && c.operation.stage !== 'assault') return null;
    const kind = c.cat === 'monster' ? 'monster' : c.type;
    const eff = CONTRACT_EFFECTS[kind].win;
    const parts = [];
    // L13: 평판이 움직이지 않는 세력(재앙 −100 고정·멸망·반군)은 칩을 빼고, 후원 작전은 실제 계산(Game.standingAfter — 가중치·명소·상한)으로 적는다
    const stand = (f, d) => {
      const v = Game.standingAfter(f, d);
      if (v == null) return null;
      return c.sponsored ? v - Game.standing(f) : d;
    };
    const SP_TIP = '지금 평판 기준 (평판 가중치·명소 반영). 대성공이면 의뢰 세력 평판이 더 오릅니다';
    // Q67: 「왕국 +1」 → 「왕국 평판 +1」 (전투 보고의 평판 칩과 같은 꼴)
    // L13: 후원 작전에서 상한(+100·배신자 상한)에 닿아 0 이면 칩을 빼지 않고 「평판 변화 없음 (지금 N)」 — 장악도 칩과 같은 꼴. null(평판 없는 세력)만 뺀다
    const standChip = (f, d, cls) => el('span', { class: d ? `chip ${cls}` : 'chip', title: c.sponsored ? SP_TIP : null }, factionFlag(f, 1),
      ` ${FACTIONS[f].short} 평판 ${d ? signed(d) : `변화 없음 (지금 ${Game.standing(f)})`}`);
    const di = eff.issuer && !FACTIONS[c.issuer].neutral ? stand(c.issuer, eff.issuer) : null;
    if (di != null) parts.push(standChip(c.issuer, di, 'good'));
    const dt = eff.target && c.target ? stand(c.target, eff.target) : null;
    if (dt != null) parts.push(standChip(c.target, dt, 'bad'));
    // 미뤄 둔 봉인이 있으면 같은 날 다음 재앙이 깨어나므로 (Q47) 「재앙 종식」을 약속하지 않는다 (Q49)
    if (c.final) parts.push(el('span', { class: 'chip warn', text: c.endgame?.slot<4?'승리 시 전선 돌파':`승리 시 ${FACTIONS[c.target].leader} 토벌` }));
    else if (c.type === 'battle' && c.campaign) parts.push(el('span', { class: 'chip warn', text: campaignStakes(c) }));
    else if (eff.control) {
      // Q79: 「장악도 +N」이 누구에게 무슨 뜻인지 (용어 한 줄 + 이 영지의 지금 값 — 깎는 효과는 영지 주인이 대상 세력일 때만, 올리는 효과는 의뢰주일 때만: js/contract.js)
      const pr = Game.state.provinces[c.province], own = pr && FACTIONS[pr.owner];
      const now = pr ? ` 지금 ${PROVINCES[c.province].name}: ${own ? own.short : ''} 장악도 ${pr.control}.` : '';
      // L13: 후원 작전은 지금 장악도에서 실제로 깎일 값 (Game.sponsorControlPreview — 5 로 버티는 바닥 반영). 다르면 지금 값을 함께
      const sp = c.sponsored ? Game.sponsorControlPreview(c) : undefined;
      const ctl = sp === undefined ? `장악도 ${signed(eff.control)}` : !sp || !sp.d ? `장악도 변화 없음${sp ? ` (지금 ${sp.now})` : ''}`
        : sp.d === sp.base ? `장악도 ${signed(sp.d)}` : `장악도 ${signed(sp.d)} (지금 ${sp.now})`;
      parts.push(el('span', { class: 'chip', title: `${UI.h.glossTip('control')}${now}`, text: ctl }));
    }
    if (Game.sponsorCalHit(c)) parts.push(el('span', { class: 'chip warn', text: `${FACTIONS[c.target].short} 국력 ${signed(SPONSOR_CAL_MOD)}` }));
    if (eff.relation) parts.push(el('span', { class: 'chip good', text: '양 세력 관계 개선' }));
    if (c.type === 'sabotage') parts.push(el('span', { class: 'chip warn', text: '정체 노출 위험' }));
    return el('div', { class: 'chips' }, parts);
  }

  function deathWarning(c) {
    if (!Game.battleMode()) return null;
    const special = Game.specialBattle(c);
    const risk = '실패 ' + Game.battleDeathRisk(special, 'fail') * 100 + '% · '
      + '대실패 ' + Game.battleDeathRisk(special, 'disaster') * 100 + '%';
    return el('div', { class: 'small warn death-warning', text: '쓰러진 단원 기본 전사율 · ' + risk + ' (대장 제외)' });
  }

  // 사천왕 결전 파견 창의 안내 (A9 연출 글 — js/content.js KING_STAGE): 대진표 머리 + 쓰러뜨린 간부가 있으면 그 안내
  function kingsStageLines(c) {
    if (!c.kings || typeof KING_STAGE === 'undefined') return [];
    return [el('div', { class: 'small muted', text: KING_STAGE.bracket }),
      Game.kingsOpen(c.target).length < 4 ? el('div', { class: 'small muted', text: KING_STAGE.downGone }) : null];
  }

  // 사천왕 결전 대진표 (시안 §7.1, 전투 모드만 — 굴림 모드 결전은 한 번 전투): 보낸 순서대로 용병단 1–4 가 남은 간부를 자리 순으로 맡는다 (Game.kingsSpec).
  // 줄: 용병단 대 간부 / 맞설 간부가 없는 용병단은 바로 토벌대 / 상대 없는 간부는 부전승 합류 / 이미 쓰러뜨린 간부. 아래 토벌전 두 줄.
  // 예상 전황(압도~무모)은 붙이지 않는다 (주인 12-03 「압도~무모 판단 그거 빼자」, 위 openDispatch 주석) — 시안 §7.1 의 띠 대신 상대·인원만 보인다.
  // 그래서 「지금 예상대로 합류 시」 줄도 예상 띠로 세지 않고, 지금 대진에서 반드시 합류하는 부전승 간부로 센다
  function kingsBracket(c, us) {
    if (!c.kings || !Game.battleMode() || typeof KINGS === 'undefined') return null;
    let spec = null;
    try { spec = us.length ? Game.muster(c, us) : null; } catch (e) { spec = null; }
    const cal = c.target, K = spec && spec.kings, open = Game.kingsOpen(cal), leader = FACTIONS[cal].leader;
    const own = spec ? spec.groups.filter((g) => g.side === 0) : [];
    const rows = [];
    (K ? K.duels : []).forEach((d, n) => rows.push(kingsRow({ n: n + 1, group: d.spec.groups[0], cal, slot: d.slot })));
    (K ? K.skipped : []).forEach((id) => { const g = own.find((x) => x.companyId === id); if (g) rows.push(kingsRow({ group: g, note: '맞설 간부 없음 — 바로 토벌대로', noteClass: 'muted' })); });
    const free = K ? K.free : [];
    free.forEach((slot) => rows.push(kingsRow({ cal, slot, note: '부전승 — 재앙 쪽 합류' })));
    // 아직 아무것도 고르지 않았으면 「부전승」으로 겁주지 않는다: 남은 간부를 맞설 용병단을 기다리는 줄로 보인다
    if (!K) open.forEach((slot) => rows.push(kingsRow({ cal, slot, note: '맞설 용병단을 고르세요', noteClass: 'muted' })));
    [0, 1, 2, 3].filter((i) => !open.includes(i)).forEach((slot) => rows.push(kingsRow({ cal, slot, down: true, note: '쓰러뜨림 — 이번 결전에 나오지 않음' })));
    const heads = own.reduce((a, g) => a + g.units.filter((u) => !u.recruit).length, 0);
    const names = free.map((i) => Game.kingOf(cal, i).name).join(', ');
    return el('div', { class: 'kings-bracket dispatch-bracket' },
      el('div', { class: 'small kb-title' }, uiIcon('war', 14, '', '⚔'), ' 대진표 — 각개 전투 (용병단 하나 대 간부 + 정예 4)'),
      rows,
      // 각개 전투를 모두 이겨도 부전승 간부는 합류하므로, 「가장 좋은 경우」는 부전승 간부 수로 센다 (0명일 때만 수장 혼자)
      el('div', { class: 'kb-raid small' }, !K
        ? el('div', { class: 'muted', text: `토벌전 · 용병단을 고르면 대진과 ${leader} 곁에 합류할 간부가 나옵니다.` })
        : [el('div', { text: free.length ? `토벌전 · 각개 전투 모두 승리 시: ${leader} + 부전승 간부 ${free.length}명(${names}) 대 토벌대 최대 ${heads}명`
            : `토벌전 · 각개 전투 모두 승리 시: ${leader} 혼자 대 토벌대 최대 ${heads}명` }),
          el('div', { text: `토벌전 · 각개 전투에서 진 간부는 ${leader} 곁에 더 합류` })]));
  }

  // Q79: 「출격 가능 5/5명」 옆의 「모두 탈진」이 모순으로 읽혔다 — 자동 선택 수와 직접 고를 수 있는 수를 같은 말로 (파견 창 ownPickLine)
  const EXHAUSTED_DISPATCH = '모두 탈진 · 자동 선택 0명 — 출격 준비에서 단원을 직접 고르면 출격 가능';
  // Q71: 보내기는 「출격」 한 말로 — 카드 「출격 준비」 → 창 「출격!」 → 상단 「출격 중」. 키보드 초점 이동(openDispatch 의 go)이 이 글과 견준다
  const DISPATCH_BTN = '출격 준비';
  const defaultDispatchMembers = (c, avail) => avail.filter((m) => m.fatigue < 80
    || Game.battleMode() && m.hero && m.hero === c.story?.hero);

  // Q104·검수 12-10: 같은 제목 카드 가르기 (표시만). 영지가 서로 다르면 영지 이름을 붙이고 (제목에 이미 그 영지가 들어 있으면 붙이지 않는다),
  //  그래도 같은 글이 둘 이상이면(같은 영지의 「들늑대 토벌」 둘) 게시판 순서대로 「· 1번」「· 2번」
  function rivalBrief(c) {
    if(c.ruin?.chain) return el('p',{class:'good small',text:c.ruin.guardian?
      '수호자 격파 · 최고 등급 장비 '+c.ruin.count+'개 확정 · 서로 다른 부위, 기본 보너스 +15% · 전사 위험 증가':
      '연계 의뢰 · 성공하면 다음 해에 다음 단계가 열립니다. 실패 시 다음 해에 재도전합니다.'});
    if(c.ruin) return el('p',{class:'good small',text:'기존 탐사 · 성공 시 장비 '+c.ruin.count+'개'});
    const o=Game.rivalOffer(c), rows=[];
    const salvage=Game.salvageOffer(c);
    if(salvage)rows.push('승리 시 '+salvage.tier+'등급 무기·방어구 회수 확률 최대 '+Math.round(salvage.chance*100)+'% · 일반 전리품 우선');
    const market=Game.warMarket(c.province);
    if(c.type==='escort' && market.route<100)rows.push('호위 성공 시 이 지역은 이듬해까지 우회로로 교역 정상화');
    if(market.inflation && Game.expeditionCost(c))rows.push('현지 물가 +'+market.inflation+'% 원정비 반영');
    if(c.localRate)rows.push('지역 의뢰 수요 감소 · 게시 보수에 −'+c.localRate+'% 반영');
    if(c.mobilized)rows.push('선봉에 '+c.mobilized+'명 추가 동원');
    if(c.garrison)rows.push('상대 가문 군비 '+c.garrison+'단계 · 적 체력 +'+4*c.garrison+'% / 공격력 +'+2.5*c.garrison+'%');
    if(c.regionalRate)rows.push((c.regionalRate>0?'해방 지역 +':'재해 지역 ')+c.regionalRate+'% 반영');
    if(c.tradeRate)rows.push('지역 교역과 경쟁단 '+(c.tradeRate>0?'+':'')+c.tradeRate+'% 반영');
    if(c.peaceOrder)rows.push('중재 우선 의뢰 · 보수에 120금 포함 · '+c.expires+'년까지 선점 보호');
    if(c.peaceOrder==='trade')rows.push('성공 시 교역 +2 (최대 5)');
    if(c.restoration)rows.push((c.peaceOrder?'복구단 경비':'귀환로 확보')+' · 파손과 피란 −3, 교역 +1');
    if(c.marketRate) rows.push('거래처 영향 '+(c.marketRate>0?'+':'')+c.marketRate+'% 반영');
    if(c.order)rows.push(c.order.effect);
    const front=c.war && Game.war(c.issuer,c.target)?.front;
    if(front && !front.closed)rows.push(front[c.issuer].goal+' · 승리 공헌 +'+Game.frontMerit(c,front[c.issuer]));
    if(Game.yearTurns){
      if(c.worldJob?.kind==='court'||c.feudId||Game.warIntervention(c)&&!FACTIONS[c.target]?.rebel)
        rows.push('참전 시 전쟁 피해 누적 · 전사자가 많을수록 반란 위험 증가');
      else if(Game.warIntervention(c)&&FACTIONS[c.target]?.rebel&&Game.greatKeepers().includes(c.issuer))
        rows.push('반군 진압 성공 시 대봉인 안정 +2 · 사회 불안 −8');
    }
    const rival=c.war && Game.rivalInBattle(c);
    if(rival)rows.push('적측 참전 후보 · '+rival.name+(rival.origin?' (우리 단 출신)':''));
    if(o) rows.push(o.reserved?'연말까지 우선 수주권 확보':Game.state.rivalry.teams[o.team].name+'과 수주 경쟁 · 성공 시 +'+o.bonus+'금');
    else if(Game.state.rivalry?.offer && !Game.state.rivalry.offer.reserved && Game.rivalEligible(c)) rows.push(Game.state.rivalry.offer.remaining===1?'이 의뢰에 출격하면 경쟁단이 선점합니다':'출격하면 경쟁단 선점까지 1건 남음');
    return rows.length?el('p',{class:'small warn',text:rows.join(' · ')}):null;
  }

  function guildDecisions(root) {
    const s = Game.state, l = s.ledger;
    if (!Game.yearTurns || !l) return;
    const btn = (label,disabled,onclick) => el('button',{class:'btn small guard',disabled:disabled?'disabled':null,onclick},label);
    const current = Game.guildPaths[l.path];
    const lock = s.missions.length ? '출격 중에는 변경할 수 없습니다.' :
      l.changeAt>s.day ? l.changeAt+'년부터 변경 가능' : current ? '변경 비용 100금' : '첫 선택 무료';
    root.append(el('details',{class:'career-book guild-paths'},
      el('summary',{text:'길드 운영 방침 · '+(current?current[0]:'선택 가능')}),
      el('p',{class:'small muted',text:lock+' · 선택 후 3년간 유지합니다. 전투 보정은 전투 모드에만 적용됩니다.'}),
      ...Object.entries(Game.guildPaths).map(([key,[name,note]])=>el('div',{class:'row'},
        el('div',{class:'grow'},el('strong',{text:name}),el('div',{class:'small',text:note})),
        btn(key===l.path?'적용 중':'선택',key===l.path || (!Game.battleMode() && ['elite','arcane'].includes(key)) || s.missions.length || l.changeAt>s.day || (current && s.gold<100),
          ()=>UI.confirmBox(name+' 방침을 3년간 유지합니다. '+(current?'100금을 지출합니다.':'첫 선택은 무료입니다.'),()=>Game.chooseGuildPath(key)))))));
    const o = l.transfer, m = o && s.mercs.find(x=>x.id===o.id);
    if (m) root.append(el('div',{class:'card transfer'},
      el('strong',{text:s.rivalry.teams[o.team].name+'의 이적 제안 · 올해 한정'}),
      el('p',{text:m.name+' Lv.'+m.level+' · 이적료 '+o.fee+'금 · 장비는 창고로 반환'}),
      Game.canTransfer(m)?null:el('div',{class:'small warn',text:'대장·부관·후계자나 출격·부상·미지급 상태의 단원은 이적할 수 없습니다.'}),
      btn('이적 수락',!Game.canTransfer(m),()=>UI.confirmBox(m.name+'을 이적시키면 길드를 떠납니다. 수락할까요?',()=>Game.transferMember(m.id,true))),
      btn('거절',false,()=>Game.transferMember(m.id,false))));
    if (Game.battleMode()) for (const b of l.books) {
      const targets = s.mercs.filter(m=>Game.canStudyBook(m,b));
      const pick = el('select',{'aria-label':b.label+' 전술을 배울 단원'},
        ...targets.map(m=>el('option',{value:String(m.id),text:m.name+' Lv.'+m.level})));
      root.append(el('div',{class:'card guild-manual'},
        el('strong',{text:b.guild+' · '+b.label+' 전술 교본'}),
        el('p',{class:'small',text:b.until+'년까지 · 단원 한 명의 전술 성향을 바꿉니다. 정식 전수받은 성향은 유지됩니다.'}),
        targets.length?pick:el('span',{text:'현재 배울 수 있는 단원이 없습니다.'}),
        btn('80금 인수·전수',!targets.length || s.gold<80,()=>{
          const id = Number(pick.value), m = targets.find(x=>x.id===id);
          if (m) UI.confirmBox(m.name+'의 전술을 '+b.label+' 방식으로 변경하고 교본을 소모합니다.',()=>Game.studyBook(b.key,id));
        })));
    }
    for (const a of l.refugees) {
      const cost = Game.hireCost(a), full = Game.bedsUsed()>=Game.capacity();
      root.append(el('div',{class:'row'},
        el('div',{class:'grow'},el('strong',{text:a.formerGuild+' 출신 · '+a.name}),
          el('div',{class:'small',text:Game.className(a)+' Lv.'+a.level+' · '+a.until+'년까지 · 연봉 '+Game.wage(a)+'금'})),
        btn(full?'침상 부족':cost+'금 영입',full || s.gold<cost,()=>Game.recruitDisbanded(a.id))));
    }
  }
  function regionalBoard(root) {
    const l = Game.state.ledger;
    if (!Game.yearTurns || !l) return;
    const areas = Object.entries(l.lands).filter(([,a])=>a.danger).sort((a,b)=>b[1].danger-a[1].danger);
    root.append(el('details',{class:'career-book regions'},
      el('summary',{text:'위험 영지 '+areas.length+'곳 · 황폐화 '+areas.filter(([,a])=>a.danger>=4).length+'곳'}),
      el('p',{class:'small muted',text:'실패와 기한 만료로 위험도가 오릅니다. 6년 차부터 방치한 곳은 2년마다 악화되고, 새 주민 의뢰는 단계마다 요구 전력 +4%, 보수 +8%가 적용됩니다. 위험도 4 이상이면 적이 늘고, 열린 영지 중 한 곳에 매년 수복 의뢰를 냅니다.'}),
      ...areas.map(([p,a])=>el('div',{class:a.danger>=4?'warn':'small',text:PROVINCES[p].name+' · '+a.danger+'/5 · 최근 변동 '+a.last+'년'}))));
  }
  function localBrief(c) {
    if (!Game.yearTurns) return null;
    const t = Game.rivalInBattle(c);
    const notes = [c.follow && '후속 · '+c.follow.source+' → '+(c.follow.detail || '성공 시 위험도 −3'),
      c.danger && '게시 당시 위험도 '+c.danger+'/5 · 보수와 요구 전력에 반영',
      t && t.name+(c.boss?' · 지원 부대가 있으면 합류':' · 일반 적 부대에 합류 가능')].filter(Boolean);
    return notes.length ? el('div',{class:'small warn',text:notes.join(' / ')}) : null;
  }

  function rivalStandings(root) {
    const s = Game.state, b = s.rivalry;
    if (!b) return;
    const c = s.contracts.find(x => Game.rivalOffer(x));
    const focus = { hunt: '소탕', explore: '조사', magic: '마법' };
    root.append(el('details', { class: 'career-book' },
      el('summary', { text: '경쟁 용병단 · ' + (c ? b.teams[b.offer.team].name + ' — ' + c.title + (b.offer.reserved?' (우선 수주)':' (+' + b.offer.bonus + '금)') : '상대별 전적 보기') }),
      el('p', { class: 'muted small', text: '경쟁 의뢰를 완수하면 해당 분야의 거래처를 확보합니다. 우선 수주권 없이 다른 경쟁 대상 의뢰 2건을 먼저 처리하거나 해를 넘기면 상대가 선점합니다. 같은 지원자를 두고 영입한 결과도 전적에 포함됩니다.' }),
      el('p', { class: 'muted small', text: '추가 보수는 기본 보수의 20%입니다. 상대에게 뒤진 만큼 1승 차이마다 5%p씩 올라 최대 40%가 됩니다.' }),
      el('p',{class:'small muted',text:'공동 훈련은 연 1회 신뢰 +2입니다. 신뢰 2 이상이면 3년간 보스전 원군으로, −3 이하면 전쟁에서 적으로 만날 수 있습니다. 경쟁은 신뢰를 1씩 낮춥니다.'}),
      ...b.teams.map((t,i) => el('div',{class:'row'},
        el('div',{class:'grow'},el('strong',{text:t.name+' · '+t.generation+'대 '+t.chief+' ('+(s.day-t.born)+'세)'}),
          el('div',{class:'small',text:focus[t.specialty]+' 선호 · 우리 길드 '+t.losses+'승 '+t.wins+'패 · 세력 '+t.power+'/10 · 신뢰 '+t.bond}),
          t.prospect?el('div',{class:'small',text:'영입 인재 · '+t.prospect.name}):null,
          t.successor?el('div',{class:'small',text:'우리 길드 출신 대장 후보 · '+t.successor.name}):null,
          t.pact>=s.day && t.bond>=2 ? el('div',{class:'small good',text:t.pact+'년까지 보스전 협력'}):null),
        el('button',{class:'btn small guard',disabled:!Game.battleMode() || t.feud || t.giftYear===s.day || s.gold<60?'disabled':null,
          onclick:()=>Game.guildPact(i)},t.giftYear===s.day?'훈련 완료':'공동 훈련 60금'))),
      ...b.history.map(line => el('div', { class: 'small muted', text: line }))));
  }

  function groundPreview(c) {
    if (c.operation?.stage === 'recon') return null;
    const plan = Game.groundPlan(c.operation ? { ...c, operation: { ...c.operation, stage: 'assault' } } : c);
    if (!plan) return null;
    const map = el('canvas');
    map.width = 640; map.height = 180;
    map.style.cssText = 'display:block;width:100%;max-width:640px;margin:6px auto;border-radius:6px;background:#192d2a';
    const ctx = map.getContext('2d');
    Battle.drawGround(ctx,{ground:plan},x=>x*2,y=>(y-80)*2);
    return el('details', { class:'small' },
      el('summary', {text:(c.operation ? '결전' : '전장') + ' 지형도 · 왼쪽 아군 / 오른쪽 적군'}), map,
      el('div', { class:'muted', text:'예상 전력에는 지형 효과가 포함되지 않습니다. 판단에 성공한 단원은 위험 지대를 피하고 사격할 자리를 찾습니다.' }));
  }

  function raidGuidance(enemy, size) {
    const options = Game.raidRecommendation(enemy, size);
    if (!options?.length) return null;
    const levels = options.map(r => r.count + '부대 Lv.' + r.level).join(' / ');
    return el('div', {class:'small warn', text:'권장 · ' + levels + ' (부대당 5명, 일반 단원 기준)'});
  }

  function operationBrief(c) {
    const ground = Game.groundBrief(c);
    if (!c.operation) return ground ? el('div', { class: 'small muted', text: ground }) : null;
    const works = Game.battleMode() ? Game.siegeWorks(c) : {};
    const { stage, tried, cleared, base } = c.operation;
    const recommendation = Game.siegeRecommendation(base);
    const guidance = recommendation && (() => {
      const {kind, rating, slots, two, three} = recommendation;
      const title = kind + ' 최종 결전 ★' + rating;
      if (slots === 1) return title + ' · 지원 참전 · 1부대만 출격 가능';
      const options = [];
      if (slots >= 3 && three) options.push('Lv.' + three + ' 이상 3부대');
      if (two) options.push('Lv.' + two + ' 이상 2부대');
      if (!options.length) return title + ' · 2부대는 추가 작전 권장';
      const required = slots >= 3 && base.size > 10 && Stats.KN.GREAT_HEADS ? ` · 대성공은 ${base.size}명 이상 필요` : '';
      return title + ' · 보급 차단·증원 저지 성공 후 권장 · ' + options.join(' 또는 ') + ' (부대당 5명, 일반 단원 기준)' + required;
    })();
    const steps = [['recon', '정찰'], ['supplies', '보급 차단'], ['reserves', '증원 저지'], ...Object.entries(works).map(([k,v]) => [k,v[0]]), ['assault', '결전']];
    const note = {
      recon: '즉시 귀환 · 정찰에 성공하면 결전과 선택 작전이 열립니다. 실패하면 공략을 중단합니다.',
      supplies: '선택 · 1계절 · 성공 시 결전의 적 체력 −45%. 실패하면 다시 시도할 수 없습니다.',
      reserves: '선택 · 1계절 · 성공 시 결전의 적 부대마다 일반 병사 1명 감소. 실패하면 다시 시도할 수 없습니다.',
      assault: '1계절 · 지금 결전에 나서면 남은 작전을 포기합니다. 준비가 부족하면 큰 전력 우위가 필요합니다.'
    };
    return el('div', { class: 'operation-brief small' },
      guidance ? el('div', {class:'warn', text:guidance}) : null,
      el('div', { class: 'chips' }, steps.map(([k, label]) => {
        const done = cleared.includes(k), used = tried.includes(k);
        return el('span', { class: 'chip ' + (done ? 'good' : used ? 'bad' : stage === k ? 'warn' : 'muted'),
          text: (done ? '✓ ' : used ? '실패 · ' : stage === k ? '▶ ' : '') + label });
      })),
      el('div', { text: note[stage] || '선택 · 1계절 · 성공 시 결전에서 ' + Game.siegeWorks(c)[stage][1] + '. 실패 시 재시도 불가.' }),
      ground && stage !== 'recon' ? el('div', { text: '결전 지형 · ' + Game.groundBrief({ ...c, operation: { ...c.operation, stage: 'assault' } }) }) : null,
      stage === 'assault' ? el('div', { class: 'good', text: '적 약화 · ' + [
        cleared.includes('supplies') && '체력 −45%', cleared.includes('reserves') && '부대당 일반 병사 −1'
      ].filter(Boolean).join(' · ').replace(/^$/, '없음') }) : null);
  }

  function cardTitle(c) {
    const same = Game.state.contracts.filter((x) => x.title === c.title);
    if (same.length < 2) return c.title;
    const pn = (x) => (PROVINCES[x.province] ? PROVINCES[x.province].name : '');
    const many = new Set(same.map(pn)).size > 1;
    const part = (x) => (many && pn(x) && !x.title.includes(pn(x)) ? pn(x) : '');
    const twins = same.filter((x) => part(x) === part(c));
    return [c.title, part(c), twins.length > 1 ? `${twins.indexOf(c) + 1}번` : ''].filter(Boolean).join(' · ');
  }
  function contractCard(c) {
    const s = Game.state;
    const t = QUEST_TYPES[c.type];
    const story = c.story ? HEROES[c.story.hero] : null;
    const free = contractReadyCompanies(c);
    const go = c.campaign ? goCompanies(c) : null, heads = go && go.length ? campaignHeads(c, go) : 0;   // D44-4
    const manualOnly = free.length && free.every((co) => co.own && !defaultDispatchMembers(c, Game.availableMembers(co)).length);
    // Q104: 이야기 의뢰는 그 영웅이 출격 단원에 있어야 한다 (Game.storyHeroMissing) — 출격 중·부상이면 지금은 보낼 수 없으므로 단추에 때를 적고 끈다 (까닭 글은 위 dispatchNote 한 번)
    const heroM = story ? s.mercs.find((m) => m.hero === c.story.hero) : null;
    const heroLock = heroM && heroM.companyId != null ? (heroM.status === 'quest' ? '귀환 후 출격' : heroM.status === 'injured' ? '회복 후 출격' : null) : null;
    const visual = c.enemy
      ? (enemyEmblem(c.enemy, 44) || Sprites.clone(Sprites.monster(c.enemy, 3, 0), 'monster'))
      : (factionCrest(c.target || c.issuer, 44) || Sprites.clone(Sprites.merc(UI.h.soldierLook(c.target || c.issuer, c.id), 3, 0, true), 'monster'));
    const banner = c.raidSize ? el('div',{class:'story-banner boss-banner',text:armyLabel(c)})
      : c.final ? el('div', { class: 'story-banner final-banner' }, uiIcon('skull', 14, '', '☠'), ` 최종 결전 · 용병단 최대 ${c.campaign.slots}개 투입 · ${FACTIONS[c.target].name}${c.kings ? ` · 남은 간부 ${Game.kingsOpen(c.target).map((i) => `[${KING_ROLES[i].name}] ${Game.kingOf(c.target, i).name}`).join(', ') || '없음 — 수장과 바로 토벌전'}` : ''}`)
      : c.campaign ? el('div', { class: 'story-banner campaign-banner' }, uiIcon('war', 14, '', '⚔'), ` 대규모 결전 · 용병단 최대 ${c.campaign.slots}개 투입 · ${c.campaign.side === 'attack' ? '공격 측' : '방어 측'}`)
      : story ? el('div', { class: 'story-banner' }, uiIcon('star', 14, '', '★'), ` ${story.name}의 이야기 ${c.story.ch + 1}장`)
      : c.capStory ? el('div', { class: 'story-banner captain-banner' }, uiIcon('crown', 14, '', '♛'), ` 대장 영입 · ${CAPTAINS[c.capStory.key].name} ${c.capStory.ch + 1}/${CAPTAINS[c.capStory.key].chapters.length}장`)
        : c.boss ? el('div', { class: 'story-banner boss-banner' }, uiIcon('skull', 14, '', '☠'), ` 지역 보스 · ${BOSSES[c.boss].name}`)   // Q67: 큰 재앙(세력)과 구별 — 출현 공지의 「지역 보스」 칩과 같은 말
        : c.scourge ? el('div', { class: 'story-banner boss-banner' }, uiIcon('skull', 14, '', '☠'), ` 재해 · ${FACTIONS[c.scourge].name} — 이기면 봉인이 다시 닫힙니다`) : null;
    return el('div', { class: `card quest-card cat-${c.cat} ${story ? 'story' : ''} ${c.boss || c.scourge ? 'boss' : ''} ${c.campaign ? 'campaign' : ''} ${c.final ? 'final' : ''}` },
      Game.contractPost(c)?el('button',{class:'linkish small',text:Game.postName(Game.contractPost(c))+' ›',onclick:()=>openPost(Game.contractPost(c))}):null,
      c.crisisRate?el('div',{class:'small warn',text:'재앙 전시 감액 · 평시 보수의 '+c.crisisRate+'% 지급'}):null,
      banner, rivalBrief(c), localBrief(c), operationBrief(c),
      c.endgame ? finalGuidance(c) : c.raidSize ? raidGuidance(c.enemy, c.raidSize) : null,
      el('div', { class: 'card-head' },
        el('div', { class: 'quest-icon' }, visual),
        el('div', { class: 'card-title' },
          el('div', { class: 'name', text: cardTitle(c) }),
          c.worldJob?el('div',{class:'small',text:c.worldJob.desc}):null,
          el('div', { class: 'sub' }, el('span', { class: `qtype q-${c.type}`, text: t.name }), ' ',
            el('span', { class: 'stars', text: `난이도 ★${c.level}` }),   // Q67: 「난이도」를 title 이 아닌 본문으로
            c.level >= Game.boldStar() && Game.boldWanted() ? el('span', { class: 'chip small bold-star', title: `길드 기준 ★${Game.boldStar()} 이상 — 도박꾼 계열 대장 과제에 셉니다`, text: '기준 ★ 이상' }) : null,
            trialChip(c)),
          el('div', { class: 'small muted' }, `${PROVINCES[c.province].name}`))),
      el('div', { class: 'parties' },
        el('span', { class: 'small muted', text: '의뢰주' }), factionTag(c.issuer),
        c.target ? el('span', { class: 'small muted', text: '대' }) : null, c.target ? factionTag(c.target) : null,
        c.enemy ? el('span', { class: 'small muted', text: `· ${c.enemy}` }) : null),
      el('div', { class: 'quest-info' },
        c.sponsored ? el('div', { class: 'muted' }, icon('coin'), ' 후원 · 보상 없음')
          : el('div', { class: c.war ? 'war-gold' : '' }, icon('coin'), ` 보상 ${goldNum(c.reward)}`, c.war ? el('span', { class: 'chip war', text: Game.armySize(c) ? '대회전 · '+armyLabel(c) : '전쟁' }) : null),
        el('div', {}, icon('star'), ` 명성 +${c.rep}`),
        // 예상 전황(압도~무모)은 보이지 않는다 (주인 12-03 「압도~무모 판단 그거 빼자」): 난이도 ★ 와 권장 인원을 보고 용병단 전력은 플레이어가 판단한다
        Game.battleMode() ? dispatchNote(c, free.length, manualOnly) : el('div', { text: `권장 전투력 ${Game.effectiveReq(c)}` }),
        !Game.battleMode() && manualOnly ? el('div', { class: 'small warn', text: EXHAUSTED_DISPATCH }) : null,
        // D47: 「권장 n명」 풀이 「?」 — 「?」 가 「·」 대신 두 토막을 가르고, 칸이 좁으면 「권장 n명 ?」 뒤에서 접는다 (css .size-line)
        el('div', { class: 'size-line' }, el('span', { class: 'nowrap' }, el('span', { title: sizeTip(), text: `권장 ${c.size}명` }), UI.h.tipMark(sizeTip(), '권장 인원 설명')),
          el('span', { text: Game.instantContract(c) ? '즉시 귀환 · 피로 +'+Game.marchFatigue(0,c) : `기본 소요 ${Game.tripTime(Game.yearDuration(c, c.days))}` })),
        Game.expeditionCost(c) ? el('div',{class:'small warn',text:'출격 시 원정비 '+Game.expeditionCost(c)+'금 · 패배 시에도 지불'}) : null,
        c.sealBounty ? el('strong',{class:'bad',text:'작전 성공 시에만 보수 지급'}) : null,
        Game.assaultPenalty(c) ? el('strong',{class:'bad',text:'패배 시 보수 없음 · 배상금 '+goldNum(Game.assaultPenalty(c))+'금'}) : null,
        // D44-4: 결전(지원·주도·최종)은 지금 보낼 수 있는 인원을 권장 옆에 — 권장보다 적어도 출격할 수 있다 (승산이 아니라 인원 수만)
        heads ? el('div', { class: 'small campaign-heads', title: `현재 = 지금 보낼 수 있는 용병단을 인원 많은 순으로 최대 ${Game.dispatchSlots(c)}개 골라, 탈진하지 않은 대기 단원 수(외부 용병단은 그 인원)를 더한 수${headsParts(c, go)}. 권장 인원보다 적어도 출격할 수 있습니다`,
          text: `현재 ${heads}/권장 ${c.size} · 출격 가능` }) : null,
        el('div', { class: 'muted', text: c.final || c.expires === STORY_EXPIRES ? '마감 없음' : c.expires <= s.day ? '오늘 마감' : `마감까지 ${c.expires - s.day}일` })),
      effectPreview(c),
      deathWarning(c),
      tiebreakNote(c),
      landmarkNote(c),
      el('div', { class: 'card-foot' },
        el('span', { class: 'muted small', text: story ? `${story.name} 필수` : weightHint(c.type) }),
        el('button', { class: 'btn', text: heroLock || DISPATCH_BTN, 'data-fkey': `dispatch-${c.id}`, disabled: free.length && !heroLock ? null : 'disabled', onclick: () => openDispatch(c) })));
  }

  // 영입 시험 칩 (§6.4.2 §10-2): 이 의뢰를 지금 보내 이기면 셀 대장만 (Game.capTrialHit — ★ 는 지금 기준). 넓힌 시험 1 처럼 모든 보통 카드가 맞는 대장은 빼고 (게시판 소음),
  // 마지막 시험은 ★ 를 이미 확인했다. test.noDown 을 켜면 「쓰러지지 않고」 조건을 title 에 적는다 (칩은 쓰러질지 모름)
  // Q66: 판정은 귀환일에 하므로 그사이 넓혀질 시험(Game.capTrialHitAtReturn — 카드의 c.days 로 귀환일 예정)도 title 에 적고, 그것만 있으면 「시험(넓힘 뒤)」 칩
  function trialChip(c) {
    if (!Game.capTrialOn()) return null;
    // 게시판 소음: 넓힘 직전 며칠은 맞는 보통 카드가 모두 걸리므로, 칩에는 지면 실패가 쌓이는 마지막 시험만 (앞 시험의 넓힘 뒤 줄은 파견 창에만 — dispatchTrialNote)
    const hits = Game.capTrialHit(c).filter((h) => !h.relaxOnly), later = Game.capTrialHitAtReturn(c, Game.yearDuration(c, c.days)).filter((h) => h.last);
    if (!hits.length && !later.length) return null;
    const nm = (k) => CAPTAINS[k].name, why = trialWhy(hits, later, Game.yearDuration(c, c.days)).join('\n');
    const text = hits.length ? `시험 · ${nm(hits[0].key)}${hits.length > 1 ? ` 외 ${hits.length - 1}` : ''}${later.length ? ` +넓힘 ${later.length}` : ''}`
      : `시험(넓힘 뒤) · ${nm(later[0].key)}${later.length > 1 ? ` 외 ${later.length - 1}` : ''}`;
    return el('span', { class: 'chip small', title: why, text });
  }
  // 마지막 시험 통과 뒤 (Game.capTrialPassWay — 맞수가 시험 중이면 그날 합류가 아니라 갈림길, capTrialClear)
  // short: 괄호 안에 들어가는 짧은 꼴 (넓힘 뒤 줄)
  function trialPassTail(key, short) {
    const way = Game.capTrialPassWay(key), dep = Game.capTrialDepartureText(key).replace(/\.$/, '');
    if (way === 'join') return '그날 합류';
    if (way === 'fee') return '입단 준비금을 내면 합류';
    const fee = way === 'feeFork' ? '입단 준비금을 내면 ' : '';
    return short ? `${fee}갈림길 — ${dep}` : `${fee}갈림길에서 맞이할 대장을 고릅니다 (${dep})`;
  }
  // 마지막 시험을 이번에 이기면: 승리 수(sp.tp + 1)가 need 에 닿을 때만 통과 (capTrialWin — 뒤 단계 대장은 need 2), 아니면 몇 승째인지만.
  // short: 넓힘 뒤 줄 (앞에 「마지막 시험」을 이미 적음)
  function trialFinalWin(key, sp, short) {
    const got = sp.tp + 1;
    if (got >= sp.need) return short ? `통과(${trialPassTail(key, true)})` : `통과 — ${trialPassTail(key)}`;
    return short ? `마지막 시험 ${got}/${sp.need}승` : `${got}/${sp.need}승 (${sp.need}승을 채우면 통과 — ${trialPassTail(key)})`;
  }
  // 칩 title·파견 창의 시험 줄: 지금 세는 시험 + 귀환일(오늘 + days, 예정)에 넓혀져 셀 시험 (지면: 마지막 시험만 실패 1번 — capTrialWin)
  function trialWhy(hits, later, days) {
    const nm = (k) => CAPTAINS[k].name;
    const now = hits.map((h) => {
      const sp = Game.capTrialSpec(h.key), n = nm(h.key);
      // L10 T3: 마지막 시험은 지면 실패 1번 (capTrialWin cs.tf — 진척·넓힘 시계 그대로, 영입은 끝나지 않음)
      return h.last ? `${sp.noDown ? '이기고 한 명도 쓰러지지 않으면' : '이기면'} ${n}의 마지막 시험 「${sp.ch.title}」 ${trialFinalWin(h.key, sp)}. ${sp.noDown ? '지거나 쓰러지면' : '지면'} 마지막 시험 실패 1번 — 다시 도전할 수 있습니다`
        : `이기면 ${n}의 시험 「${sp.ch.title}」에 셉니다`;
    });
    const then = later.map((h) => {
      const sp = Game.capTrialSpec(h.key), n = nm(h.key), t = sp.ch.title, at = h.at === h.ret ? '그날' : `${h.at}일째에`;
      // Q67: 넓힘이 무엇을 바꾸는지 (지역·종류 제한만 — 마지막 시험의 ★ 기준은 그대로, capTrialFits)
      const head = `${Game.tripTime(days)} 뒤(${Game.returnDate(Game.tripDate(days))} 예정) 돌아오면 ${n}의 ${sp.last ? '마지막 시험' : '시험'} 「${t}」${josa(t, '이', '가')} ${at} 넓혀져(지역·종류 제한이 풀림${sp.last ? ', ★ 기준은 그대로' : ''}) 이 의뢰도 셉니다`;
      return sp.last ? `${head} — ${sp.noDown ? '이기고 한 명도 쓰러지지 않으면' : '이기면'} ${trialFinalWin(h.key, sp, true)}, ${sp.noDown ? '지거나 쓰러지면' : '지면'} 마지막 시험 실패 1번 — 다시 도전할 수 있습니다`   // L10 T3
        : `${head} (이길 때만)`;
    });
    return [...now, ...then];
  }
  // Q96: 파견 창의 실제 소요 — 카드의 「기본 소요」에 편성·세력 혜택·1일 하한을 더한 값과 귀환 날짜 (js/contract.js dispatch returnDay = day + contractDays)
  function tripText(c, us) {
    const d = Game.contractDays(c, us);
    const fee=Game.expeditionCost(c), fine=Game.assaultPenalty(c);
    return (fine?'패배 시 배상금 '+goldNum(fine)+'금 · 총 손실 '+goldNum(fee+fine)+'금 · ':'')+(fee?'원정비 '+fee+'금'+(Game.state.gold<fee?' (부족)':'')+' · ':'')+(d ? `총 소요 ${Game.tripTime(d)} · ${Game.returnDate(Game.tripDate(d))} 귀환 예정 · 피로 +${Game.marchFatigue(d,c)}` : '즉시 귀환');
  }
  // 파견 창: 이 출격이 셀 영입 시험 (소요 days 일 — 고른 용병단의 Game.contractDays, 아직 없으면 카드의 c.days)
  // Q79: 시험 중인 대장마다 셈에 드는지 — 넓힌 시험 1(relaxOnly, 게시판 칩에서는 뺌)도 여기서는 「셈」으로 보인다. 안 들면 「셈 안 됨」과 짧은 까닭 (trialMissWhy)
  function dispatchTrialNote(c, days) {
    if (!Game.capTrialOn()) return null;
    const hits = Game.capTrialHit(c), later = Game.capTrialHitAtReturn(c, days);
    const miss = Game.capTrialKeys().filter((k) => !hits.some((h) => h.key === k) && !later.some((h) => h.key === k));
    if (!hits.length && !later.length && !miss.length) return null;
    const lines = trialWhy(hits, later, days);
    return el('div', { class: 'small trial-note' }, ...lines.map((t, i) => el('div', { class: i < hits.length ? 'good' : 'warn', text: `${i < hits.length ? '시험에 셈' : '시험(넓힘 뒤)'} · ${t}` })),
      ...miss.map((k) => el('div', { class: 'muted', text: `시험 셈 안 됨 · ${CAPTAINS[k].name}의 ${Game.capTrialName(Game.capTrialSpec(k))} — ${trialMissWhy(k, c)}` })));
  }
  // 이 의뢰가 그 시험에 세지 않는 까닭 (Game.capTrialFits 순서: 보통 의뢰 → 마지막 시험 ★ → 지역·종류 「맞음」). 시험을 낸 날 뒤 보낸 출격만 세는 조건은 오늘 보내면 늘 맞다
  function trialMissWhy(key, c) {
    const sp = Game.capTrialSpec(key);
    if (!Game.capTrialPlain(c)) return '특별 의뢰는 시험에 세지 않습니다';
    if (sp.last && !(c.level >= sp.star)) return `마지막 시험은 ★${sp.star} 이상만 셉니다 (이 의뢰 ★${c.level})`;
    const pv = PROVINCES[c.province], rg = pv && pv.region ? Game.lmRegionName(pv.region) : null;
    return `조건(${Game.capTrialWhat(sp, '또는')})에 맞지 않음 — 이 의뢰: ${[rg, QUEST_TYPES[c.type].name].filter(Boolean).join(' · ')}`;
  }

  // 봉인의 속삭임 (M6, 주인 결정 2026-12-02 6): 영웅은 강화된 세력 소속. 그 세력을 상대로 한 의뢰면 영웅이 적을 이끌고 (적대 —
  // 이기면 배신자 길드), 그 세력이 낸 의뢰면 영웅이 아군 지원 부대를 이끈다 (편승 — 토벌 보상·배신자 낙인 없음)
  function tiebreakNote(c) {
    const tb = Game.state.tiebreak;
    if (!tb || !tb.f || !Game.tbHeroOf) return null;
    const F = FACTIONS[tb.f], foe = Game.tbHeroOf(c), ally = Game.tbAllyOf(c);
    if (foe) return el('div', { class: 'small warn tb-note' }, factionFlag(tb.f, 1),
      ` ${F.name}의 영웅 ${foe.name}${josa(foe.name, '이', '가')} 상대편에 섭니다. 이기면 ${F.short}${josa(F.short, '은', '는')} 길드를 배신자로 여깁니다.`);
    if (ally) return el('div', { class: 'small good tb-note' }, factionFlag(tb.f, 1),
      ` ${F.name}의 영웅 ${ally.name}${josa(ally.name, '이', '가')} 길드 편에서 함께 싸웁니다 (편승 — 지원 부대를 이끌거나, 자리가 남으면 따로 한 부대로).`);
    return null;
  }

  // 명소 (M7): 원군 (주인 세력 의뢰 · 같은 지역, 답 30), 재앙이 쥔 명소의 괴물 원군 (답 31), 봉인 강화 의뢰의 깃털
  function landmarkNote(c) {
    // 원군은 전투 모드의 전장에만 선다 (굴림 모드의 성공 확률은 원군을 보지 않는다). 아군 원군은 보낸 용병단이 지원 부대 자리를 다 채우면 서지 못한다 (js/muster.js)
    const rf = Game.battleMode() ? Game.lmReinforce(c) : null, out = [];
    if (rf && rf.ally) out.push(el('div', { class: 'small good ic-line' }, uiIcon('landmark', 14, '', '🏛'), ` 원군: ${Game.lmReinforceLabel(rf.ally.unit, rf.ally.count, rf.ally.name)} — 지원 부대 자리가 남으면`));
    if (rf && rf.foe) out.push(el('div', { class: 'small bad ic-line' }, uiIcon('landmark', 14, '', '🏛'), ` 적 원군: ${rf.foe.mon || FACTIONS[rf.foe.f].unitName} (${rf.foe.name})`));
    // 봉인이 그새 바뀐 봉인 강화 (M7): 게시판에는 남지 않지만 (fillContracts·불러오기·dispatch 가 내린다) 남아 보이면 깃털 대신 까닭을 적는다
    const st = c.lmFeather && Game.lmStale(c);
    if (c.lmFeather) out.push(st ? el('div', { class: 'small bad ic-line' }, uiIcon('feather', 14, '', '🪶'), ` ${Game.lmStaleWhy(st)} — 깃털 없음`) : el('div', { class: 'small good ic-line' }, uiIcon('feather', 14, '', '🪶'), ` 이기면 「${c.lmFeather}」`));
    return out.length ? el('div', { class: 'landmark-note' }, out) : null;
  }

  function weightHint(type) {
    const w = QUEST_TYPES[type].weights;
    const names = { str: '힘', dex: '민첩', int: '지력' };
    return `${names[Object.keys(names).sort((a, b) => w[b] - w[a])[0]]} 중시`;
  }

  // 귀환을 기다릴 때의 안내: 넘기기 단추, 그리고 용병단이 하나뿐이면 둘째 용병단 (사무실·금화가 허락하면)
  function waitHint() {
    const s = Game.state, own = Game.ownCompanies();
    // 모두 나가 있을 때와, 집에 있는 용병단이 있지만 보낼 단원이 없을 때(모두 부상·빈 용병단)를 가른다 (넘기기는 둘 다 귀환·회복에서 멈춘다)
    const lines = [Game.yearTurns ? '지금 출격할 수 있는 단원이 없습니다. 다음 계절에 복귀와 회복을 확인하세요.' : Game.waitingForOwnReturn() ? '직속 용병단은 모두 출격 중입니다. 외부 용병단을 보내지 않으려면 위의 「직속 귀환까지 ▶▶」를 누르세요.'
      : Game.allAway() ? '모든 용병단이 의뢰에 나가 있습니다. 위의 「귀환까지 ▶▶」로 귀환하는 날까지 넘길 수 있습니다.'
      : '지금 보낼 수 있는 용병단이 없습니다 (의뢰에 나갔거나, 남은 용병단에 나갈 수 있는 단원이 없습니다). 위의 「귀환까지 ▶▶」로 귀환하거나 단원이 회복하는 날까지 넘길 수 있습니다.'];
    if (own.length === 1) {
      if (own.length < Game.maxCompanies()) lines.push(SECOND_COMPANY_HINT, '용병단 탭의 창설 버튼 옆에서 남는 금화와 다음 정산 예상 지출을 확인할 수 있습니다.');
      // Q67: 「시설 탭에서 사무실을 증축」을 누르면 시설 탭의 사무실 줄로 (390 에서 시설 탭을 옆으로 밀어 찾지 않게)
      else if (s.facilities.barracks < FACILITIES.barracks.max) lines.push(['둘째 용병단을 만들려면 ',
        el('button', { type: 'button', class: 'linkish', onclick: () => jumpTab('facilities', ['.facility[data-fac="barracks"]']) }, '시설 탭에서 사무실을 증축'),
        '하세요.'], SECOND_COMPANY_HINT);
    }
    return lines.flatMap((x, i) => [i ? ' ' : '', ...[].concat(x)]);
  }

  // Q79: 영입 시험에 셀 의뢰 — capTrialHit + capTrialHitAtReturn (게시판 칩과 같은 두 판정: 지금 보내 이기면 + 귀환 전에 넓혀질 마지막 시험 「시험(넓힘 뒤)」).
  // 칩은 넓힌 시험 1(relaxOnly)을 빼지만 셈에는 들어간다 (그때 배너 조건은 「어느 의뢰든」)
  const trialHits = (key) => Game.state.contracts.filter((c) => Game.capTrialHit(c).some((h) => h.key === key) || Game.capTrialHitAtReturn(c, Game.yearDuration(c, c.days)).some((h) => h.key === key));
  // 이 의뢰의 게시판 「시험」 칩(trialChip)에 그 대장이 들어가는가 — 같은 두 걸러내기 (넓힌 시험 1 relaxOnly 는 빠지고, 넓힘 뒤 줄은 마지막 시험만)
  const trialChipFor = (c, key) => Game.capTrialHit(c).some((h) => h.key === key && !h.relaxOnly) || Game.capTrialHitAtReturn(c, Game.yearDuration(c, c.days)).some((h) => h.key === key && h.last);
  let trialFilter = null;   // 의뢰 탭을 그 대장의 시험에 맞는 의뢰만으로 (화면만 — 탭을 옮기면 풀림)
  // Q104: 지도에서 방금 연 지부가 소문 대장에게 연락했나 { p, day, text } (화면만 — 저장하지 않는다)
  let branchMet = null;
  function openBranch(p) {
    const s = Game.state, had = !!s.branches[p];
    const before = Game.capRumorOn() ? Game.capRumorUnmet().filter((k) => !Game.capContact(k)) : [];
    Game.buildBranch(p);
    if (had || !s.branches[p]) return;
    const met = before.filter((k) => Game.capContact(k));
    if (!met.length) { branchMet = null; return; }
    const first = Object.keys(s.captains || {}).find((k) => met.includes(k)), when = Game.capComeWhen('내일', first);
    const names = met.map((k) => CAPTAINS[k].name).join('·');
    // 때의 말은 Game.buildBranch 일지와 같다 (둘 이상이면 한 명씩 차례대로)
    const many = when === '내일' ? '내일부터' : /다음 날$/.test(when) ? `${when}부터` : when;
    branchMet = { p, day: s.day, text: `${names}에게 연락함 · ${met.length < 2 ? `${when} 방문` : `${many} 한 명씩 차례대로 방문`}` };
    Game.emit();
  }
  // L22·Q106: 시설 「접수대 보고서에서 찾기」로 찾는 스태프 역할 (화면만 — 접수대를 떠나면 풀림)
  let staffSeek = null;
  // D44-2: 의뢰 탭 빠른 거르기 (화면만 — 탭을 옮기면 풀림). short: 카드의 「기본 소요」 1~2일 · go: 지금 출격 준비를 열어 보낼 수 있는 의뢰
  const quick = { query:'', instant:false, short: false, go: false };
  // D44-2·4: 지금 이 의뢰에 보낼 수 있는 용병단 — 출격 준비 창과 같은 잠금(js/ui-tabs.js openDispatch lockedOf: 직속은 대기 단원이 있어야, 외부는 거절하지 않아야,
  // 최종 결전은 직속만)과 이야기 의뢰의 영웅(그 영웅이 대기 중인 직속 — Game.dispatch 의 storyHeroMissing). 결과를 재지 않는다
  function goCompanies(c) {
    let free = contractReadyCompanies(c).filter((co) => co.own || !c.kings);
    if (c.story) free = free.filter((co) => co.own && Game.availableMembers(co).some((m) => m.hero === c.story.hero));
    return free;
  }
  // D44-4: 결전 카드의 「현재 n」 — 보낼 수 있는 용병단을 사람 많은 순으로 이 결전에 넣을 수 있는 수(Game.dispatchSlots)까지 더한 인원.
  // 직속은 출격 준비 창의 자동 선택(탈진 빼고 — defaultDispatchMembers), 외부는 그 용병단 인원. 권장 인원은 출격 잠금이 아니다
  function campaignHeads(c, free) {
    const sizes = free.map((co) => (co.own ? defaultDispatchMembers(c, Game.availableMembers(co)).length : co.size)).filter((n) => n > 0).sort((a, b) => b - a);
    return sizes.slice(0, Game.dispatchSlots(c)).reduce((a, n) => a + n, 0);
  }
  // D47: 위 「현재 n」 을 직속·외부로 나눈 풀이 (같은 고르기 — 인원 많은 순, 같은 인원이면 목록 순이라 합은 campaignHeads 와 같다). 외부가 없으면 빈 글
  function headsParts(c, free) {
    const rows = free.map((co) => ({ own: co.own, n: co.own ? defaultDispatchMembers(c, Game.availableMembers(co)).length : co.size })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
      .slice(0, Game.dispatchSlots(c));
    const ext = rows.filter((x) => !x.own).reduce((a, x) => a + x.n, 0);
    return ext ? ` (직속 ${rows.filter((x) => x.own).reduce((a, x) => a + x.n, 0)} + 외부 ${ext})` : '';
  }
  // D47: 「권장 n명」 풀이 — 승산이 아니라 편성 기준. 전투 판은 대성공 조건 하나(Stats.judge: 권장 인원을 채워 보냄 — KN.GREAT_HEADS)임을 적는다. 새 수는 없다
  const sizeTip = () => {
    const bm = Game.battleMode();
    return `권장 인원은 이 의뢰의 편성 기준입니다. 직속 단원과 외부 용병단 인원을 더해 셉니다${bm ? '(지원 부대·명소 원군·수습은 세지 않음)' : ''}.${bm && Stats.KN.GREAT_HEADS ? ' 대성공은 권장 인원을 채워 보냈을 때만 나옵니다.' : ''} 채워 보내도 이긴다는 보장은 아니며, 모자라도 출격할 수 있습니다.`;
  };
  // D44-1·3: 보낼 용병단이 없을 때(Game.waitingForReturn) 의뢰 탭 위 상자 — 가장 빠른 귀환과 길드에 남은 단원, 지금 할 수 있는 일 바로가기(최대 3), 다음 정산 뒤 금화.
  // 바로가기는 지금 실제로 되는 것만: 승급(출격 중이 아니고 승급비가 있음) · 시설 증축(금화가 있고, 증축해도 다음 정산에 새로 떠나는 이가 없음) ·
  // 소문 난 곳 지부(소문 판, 지금 세울 수 있고 금화가 있음 — 대장 이름은 적지 않는다) · 숙련병 스카우트(스카우팅 판). 결과·승산은 적지 않는다
  function idleBox() {
    const s = Game.state, g = goldNum;
    const soon = Math.min(...s.missions.map((mi) => Game.turnsLeft(mi)));
    const names = [...new Set(s.missions.filter((mi) => Game.turnsLeft(mi) === soon).flatMap((mi) => mi.units.map((u) => { const co = Game.company(u.companyId); return co ? `「${co.name}」` : null; })).filter(Boolean))];
    const home = s.mercs.filter((m) => m.status !== 'quest'), idle = home.filter((m) => m.status === 'idle'), hurt = home.filter((m) => m.status === 'injured');
    const spares = idle.filter((m) => m.companyId == null), spare = spares.length;
    // 검수 W1: 예비 인원 가운데 지금 들어갈 빈 자리(대기 중인 직속 용병단의 대장·부관·대원 칸 — 배속 창과 같은 잣대)가 있는 사람이 있을 때만 「배속해야 출격」
    const seat = spares.some((m) => Game.ownCompanies().some((c) => !c.missionId && !Game.slotProblem(m, c)));
    const ret = el('div', { class: 'idle-ret' },
      el('b', { text: `${Game.tripTime(soon)} 뒤 귀환: ` }), names.join('·') || '—',
      el('span', { class: 'muted', text: ` · 길드에 남은 단원 대기 ${idle.length}명${hurt.length ? ` · 부상 ${hurt.length}명` : ''}${spare ? ` (예비 ${spare}명 — ${seat ? '배속해야 출격' : '지금 들어갈 빈 자리 없음'})` : ''}` }));
    const payNow = Game.paydayForecast(undefined, s.gold);
    const pay = el('div', { class: `small ${payNow.after < 0 ? 'bad' : 'muted'}`, text: payNow.after < 0 ? `다음 정산(${Game.payWait()} 뒤) 뒤 금고 적자 ${g(-payNow.after)}금 (지금 기준)` : `다음 정산(${Game.payWait()} 뒤) 뒤 금화 ${g(payNow.after)}금 (지금 기준)` });
    return el('div', { class: 'idle-box', role: 'region', 'aria-label': '출격 중 할 수 있는 일' }, ret,
      el('div', { class: 'idle-head' }, el('b', { text: '출격 중 할 수 있는 일' })),
      idleActs(payNow), pay);
  }
  function idleActs(payNow) {
    const s = Game.state, g = goldNum;
    const acts = [];
    const promo = s.mercs.filter((m) => m.status !== 'quest' && (Game.canPromote(m) || Game.canMaster(m)) && s.gold >= Game.promoteCost(Game.canMaster(m) ? 2 : 1));
    if (promo.length) {
      const m0 = promo[0];
      acts.push(el('button', { class: 'btn small', type: 'button', onclick: () => UI.openMerc(m0.id) },
        `승급할 수 있는 단원: ${promo.slice(0, 2).map((m) => m.name).join('·')}${promo.length > 2 ? ` 외 ${promo.length - 2}명` : ''} (금화 ${g(Game.promoteCost(Game.canMaster(m0) ? 2 : 1))}) ▶`));
    }
    const fac = Object.keys(FACILITIES).filter((k) => s.facilities[k] < FACILITIES[k].max && s.gold >= Game.facilityCost(k)
      && !UI.h.newLeavers(payNow, UI.h.forecastIf(null, s.gold - Game.facilityCost(k))).length).sort((a, b) => Game.facilityCost(a) - Game.facilityCost(b));
    if (fac.length) acts.push(el('button', { class: 'btn small', type: 'button', onclick: () => jumpTab('facilities', [`.facility[data-fac="${fac[0]}"]`]) },
      `증축할 수 있는 시설: ${FACILITIES[fac[0]].name}${fac.length > 1 ? ` 외 ${fac.length - 1}곳` : ''} (금화 ${g(Game.facilityCost(fac[0]))}) ▶`));
    if (Game.capRumorOn()) {
      const spots = [], alts = new Set();
      Game.capRumorUnmet().filter((k) => !Game.capContact(k)).forEach((k) => {
        const ri = Game.capRumorInfo(k), p = ri && (Game.canBranch(ri.p) ? ri.p : Game.capRumorAlt(k));
        if (p && Game.canBranch(p) && s.gold >= Game.branchCost(p) && !spots.includes(p)) { spots.push(p); if (p !== ri.p) alts.add(p); }
      });
      // 검수 W2: 소문 난 영지가 막혀 대신 고른 영지(capRumorAlt — 같은·이웃 지역에서 연락이 닿는 곳)는 그 영지를 소문 난 곳이라 부르지 않는다
      if (spots.length) acts.push(el('button', { class: 'btn small', type: 'button', onclick: () => UI.nav.province(spots[0]) },
        `${alts.has(spots[0]) ? '소문 난 곳에 연락이 닿는 지부 열기' : '소문 난 곳에 지부 열기'}: ${PROVINCES[spots[0]].name} (금화 ${g(Game.branchCost(spots[0]))}) ▶`));
    }
    if (Game.scoutOn() && acts.length < 3 && !Game.scoutSendBlock('home') && s.gold >= Game.scoutSendCost('home')) {
      acts.push(el('button', { class: 'btn small', type: 'button', onclick: () => jumpTab('recruit', ['.scout-sites']) }, `숙련병 스카우트 보내기: 본거지 (금화 ${g(Game.scoutSendCost('home'))}) ▶`));
    }
    return acts.length ? el('div', { class: 'idle-acts' }, acts.slice(0, 3))
      : el('div', { class: 'small muted', text: '지금 바로 할 수 있는 승급·증축·지부는 없습니다.' });
  }
  function strategyBoard(root,s){
    const note=text=>el('div',{class:'small muted',text});
    const button=(text,onclick,disabled=false)=>el('button',{type:'button',class:'btn small',text,onclick,disabled});
    const board=(name,open)=>el('details',{class:'card ruin-board strategy-board',open:open?'open':null},el('summary',{},name));
    const posts=Object.keys(Game.peerage);
    const court=board('왕국 귀족 회의 · '+(s.levy?'징집령 '+s.levy.until+'년차 갱신':'동원 해제'),false);
    court.append(note('영지전 지원으로 가문별 평판과 다음 계약 보수가 변합니다. 지원금 180금으로 이번 징집에 참여시키고 평판을 8 올릴 수 있습니다.'));
    for(const name of posts){
      const lands=Game.provincesOf('crown').filter(p=>Game.crownHouse(p)===name);
      const r=s.levy?.rows.find(x=>x.name===name);
      const busy=Game.houseBusy(name);
      const status=!lands.length?'영지 상실':Game.houseFree(name)?'독립 · 왕실 징집 제외':busy?'영지전 이탈':!r?'평시':r.joined?r.reason:'거부 · '+r.reason;
      court.append(el('div',{class:'row'},el('div',{class:'grow'},
        el('b',{},name+' · '+Game.peerage[name].trait+' · 평판 '+Game.houseFavor(name)),
        note(lands.length+'곳 · '+status+' · 병력 '+Game.arms(name).troops+'/5 · 요새 '+Game.arms(name).fort+'/5 · 군자금 '+Game.arms(name).fund+'금'),
        note(posts.filter(b=>b!==name&&Game.houseBond(name,b)).map(b=>b+' '+signed(Game.houseBond(name,b))).join(' / '))),
        !Game.houseFree(name)&&!busy&&lands.length&&r&&!r.joined?button('참전 지원 180금',()=>Game.persuadeHouse(name),s.gold<180):null));
    }
    court.append(note('병력은 영지전 공세, 요새는 수비와 영토 방어에 적용됩니다. 가문은 영지 수입과 경쟁 가문의 군비를 보고 매년 투자합니다.'));
    const fee=Game.peaceCost();
    if(fee){
      const start=s.feud.start;
      court.append(button('영지전 중재 '+fee+'금',()=>UI.confirmBox(Game.feudText()+'을 끝내고 두 가문의 관계를 30, 양측 평판을 6 올릴까요?',()=>Game.brokerFeud(start)),s.gold<fee));
    }
    root.append(court);
    const plans=FACTION_KEYS.map(f=>Game.sealPlan(f)).filter(Boolean);
    if(plans.length){
      const panel=board('봉인 수호 · '+plans.length+'곳',true);
      for(const q of plans){
        const away=s.missions.some(m=>m.contract.sealTask?.key===q.key);
        panel.append(el('div',{class:'row'},el('div',{class:'grow'},
          el('b',{},FACTIONS[q.f].name+' · '+(q.step+1)+'/3 · '+q.title),
          note(q.crisis?'복구 시 다음 침공부터 전선 2곳 감소 · 최종 결전은 별도':
            '현재 부담 '+(s.cornered[q.f].strain||0)+'/100 · 단계별 성공 시 8 / 12 / 30 감소')),
          button(away?'작전 중':q.wait?'내년 재개':'출격 준비',()=>{const c=Game.postSeal(q.f);if(c)openDispatch(c);},away||q.wait)));
      }
      root.append(panel);
    }
    const supply=Game.supplyLines();
    if(supply.length){
      const b=s.frontSupply,unpaid=supply.filter(l=>!l.paid),total=unpaid.length*b.cost;
      const panel=board('재앙 전선 보급 · '+s.day+'년 · 미보급 '+unpaid.length+'곳',true);
      panel.append(el('p',{class:'small warn',text:'겨울까지 매년 보급해야 합니다. 미보급 전선은 전투에 이겨도 다음 봄에 붕괴합니다. 재앙군 상대 신규 의뢰 보수는 평시의 20%입니다.'}));
      if(b.allies?.length)panel.append(el('p',{class:'small bad',text:'올해 합류 · '+b.allies.map(k=>FACTIONS[k].short).join(', ')+' · 전선 상한 +'+b.allies.length+' · 보급 단가 +'+(15*b.allies.length)+'% · 해방 효과는 내년부터 반영'}));
      if(total)panel.append(button('남은 전선 일괄 보급 '+total+'금',()=>Game.supplyFront(),s.gold<total));
      for(const l of supply)panel.append(el('div',{class:'row'},
        el('div',{class:'grow',text:PROVINCES[l.p].name+' · '+FACTIONS[l.f].name+' · 장악도 '+s.provinces[l.p].control}),
        button(l.paid?'보급 완료':'보급 '+b.cost+'금',()=>Game.supplyFront(l.p),l.paid||s.gold<b.cost)));
      root.append(panel);
    }
    if(s.invasion&&!s.oath){
      const lines=s.invasion.lines.filter(l=>Game.invasionValid(l)),sent=lines.reduce((n,l)=>n+l.sent,0),slots=lines.reduce((n,l)=>n+l.slots,0);
      const stage=s.invasion.escalation||0;
      const panel=board('재앙 대방위전 · '+(s.invasion.wave||1)+'차 · '+lines.length+'개 전선 · '+sent+'/'+slots+'부대 출전',true);
      panel.append(note('겨울까지 구역당 직속 1부대 출격 · 다음 봄 동시 귀환 · 성공마다 장악도 +12, 실패·미배치마다 기본 −'+(10+stage)+'. 영지가 함락될 수 있습니다.'));
      if(stage)panel.append(note('장기 침공 · 적 체력 +'+stage*4+'%, 공격력 +'+stage*2.5+'%'+(stage>=2?' · 선봉에 대형 개체 합류':'')));
      for(const l of lines){
        const names=s.missions.filter(m=>m.contract.invasion&&m.contract.province===l.p)
          .map(m=>Game.company(m.units[0].companyId)?.name).filter(Boolean);
        panel.append(el('div',{class:'row'},el('div',{class:'grow'},
          el('b',{},PROVINCES[l.p].name+' · '+FACTIONS[l.f].name+' · 장악도 '+s.provinces[l.p].control),
          note(l.sent+'/'+l.slots+'부대 · '+(names.join(', ')||'미배치'))),
          button(l.sent>=l.slots?'배치 완료':'구역 방어',()=>{const c=Game.postDefense(l.p);if(c)openDispatch(c);},l.sent>=l.slots)));
      }
      root.append(panel);
    }
    if(s.lastInvasion){
      const w=s.lastInvasion,panel=board(w.year+'년차 대방위전 결과',false);
      for(const l of w.lines)panel.append(note(PROVINCES[l.p].name+' · '+l.sent+'부대 출전 · '+l.wins+'/'+l.slots+'구역 사수 · '+(l.result||'전황 변경')));
      root.append(panel);
    }
  }
  function worldOffice(root,s){
    const b=Game.worldBook(),d=b.dynasty,w=d.war,a=b.crisis,r=b.standing;
    const panel=ledgerFold('world-book','대륙 소식과 특별 의뢰'+(w?' · 왕위 계승전':'')+(a?' · '+FACTIONS[a.key].name:'')+' · 군락 '+Object.keys(b.packs).length);
    root.append(panel);
    const note=text=>el('div',{class:'small muted',text});
    const section=(key,label,...lines)=>{
      const f=ledgerFold('world-'+key,label);
      f.append(...lines.map(note));panel.append(f);return f;
    };
    panel.append(note('작전을 선택하면 올해 의뢰 게시판에 등록됩니다. 같은 작전의 다른 경로는 게시를 취소하면 선택할 수 있습니다.'));
    const seals=section('seals','봉인 복구 · 지역 재해 · 두 번째 전선','일반 재해는 방치 2년부터 약탈, 5년부터 교역로 봉쇄와 대봉인 추가 손상, 8년부터 마물 범람을 일으킵니다. 해방 작전에 성공할 때마다 방치 기간이 3년 줄어듭니다. 수호 의뢰는 수호국별로 매년 한 번 진행할 수 있습니다.');
    seals.append(note('봉쇄 첫해부터 3년마다 남은 대봉인 상한 −1. 봉쇄·범람 중 재앙군에 합류하면 재해마다 전선 상한 +1곳, 보급 단가 +15%. 직접 해방하면 상한 +1~4, 해방지와 인접 지역 일반 의뢰 보수 15년간 +20%.'));
    const offers=Game.worldOffers();
    for(const c of s.contracts.filter(c=>c.worldJob&&!offers.some(j=>Game.worldMatch(j,c.worldJob)))){
      panel.append(el('button',{class:'btn small',text:c.title+' · 조건 변경 · 게시 취소',onclick:()=>Game.cancelWorldJob(c.id)}));
    }
    panel.append(note('편지를 완수한 은퇴자와 협정 중인 현지 경쟁단이 도우면 각각 체력 +3%입니다.'));
    const court=section('court','왕위와 귀족 가문 · '+(w?'계승전 진행 중':d.ruler||'왕실'),
      w?w.loyal+'의 '+w.heir+' 대 '+w.rebel+'의 '+w.claimant+' · '+w.end+'년 결산 전까지':
        Game.crownValid()?d.next+'년 이후 차기 계승전 예정':'왕도 상실 또는 외부 위협으로 계승전 중지',
      '지지도가 가장 높은 진영이 승리합니다. 3승 시 즉시 결산하며 동점이면 적통, 찬탈, 독립 순으로 우선합니다.');
    if(w)for(const [i,path] of Game.throneRoutes.entries())court.append(note(path[0]+' '+w.votes[i]+'표'+(w.side===i?' · 지원 중 '+w.step+'/3':'')));
    for(const h of Object.keys(Game.peerage))court.append(note(h+' · '+Game.peerage[h].trait+' · 영지 '+Game.courtLands(h).length+' · 우호 '+Game.houseFavor(h)+(d.free.includes(h)?' · 독립'+(d.protected?.[h]>=s.day?' · 경비 '+d.protected[h]+'년까지':''):'')+(d.house===h?' · 집권':'')));
    for(const x of d.line.slice(-6).reverse())court.append(note(x.year+'년 '+x.title+' · '+x.king+' · '+x.house));
    const rep=section('standing','업계 평판 · 신의 '+r.honor+' / 악명 '+r.dread+' / 탐사 '+r.craft,
      '호위·구출·방어는 신의, 습격·파괴 공작은 악명, 조사·유적·공격대는 탐사 명성을 높입니다.',
      '각 평판 4 / 10 / 18부터 단계별 의뢰가 열립니다. 악명이 신의보다 10 넘게 높으면 신의 의뢰가 중지됩니다.');
    Game.reputationJobs.forEach(([key,label],i)=>rep.append(note(label+' · '+Game.fameNames[key]+' · '+(b.done['rep/'+i]||0)+'/3')));
    const trail=section('trail','미개척지 원정 · 발견 '+Object.keys(b.trails).length+'/8',
      '산길 또는 유적 서약을 마친 단원은 원정 공격 +5%. 공개된 지역에서 출발합니다. 일반 조사와 달리 여러 계절 동안 부대가 복귀하지 않습니다.',
      '거점은 매년 교역 복구, 약초·광석·탐사 명성 +1 또는 위험 -1 효과를 냅니다. 출발지 위험이 4 이상이면 중단됩니다.');
    for(const [k,t] of Object.entries(b.trails)){
      const site=Game.wilderness[k];
      trail.append(el('details',{class:'career-book'},el('summary',{text:site[0]+' · '+t.step+'/3 · '+site[5]+(t.step===3?Game.localDanger(t.p)>=4?' 중단':' 운영':' 탐사 중')}),t.log.map(note)));
    }
    const pack=section('pack','몬스터 분포와 추적','개체 수 7부터 군락이 형성되고 10부터 인접 지역으로 이동합니다. 발자국을 조사하면 공격 +6%를 받고 작은 무리의 둥지도 공격할 수 있습니다.');
    for(const [p,x] of Object.entries(b.packs))pack.append(note(PROVINCES[p].name+' · '+x.name+' '+x.count+'마리 · 위험 '+Game.localDanger(p)+(x.tracked?' · 추적 완료':'')));
    const crisis=section('crisis','재앙 저지 작전'+(a?' · '+Game.calamityStories[a.key][0]:''),
      a?Game.calamityStories[a.key][1]+' · '+a.step+'/5 · 압력 '+a.pressure+' (재앙전 공격 -'+a.pressure+'%)':'봉인이 깨지면 침공 세력에 맞는 작전이 개방됩니다.');
    if(a)crisis.append(note(Game.crisisTactics[a.key]));
    if(a)crisis.append(note((a.route==='strike'?'선제 공격 · 공격 +5%':a.route==='rescue'?'구조 · 체력 +7%':'세 번째 작전에서 선제 공격 또는 구조 선택')+' · 전선 보급과 최종 결전 별도'));
    for(const j of offers){
      const dest=({court,union:court,protector:court,rep,trail,pack,crisis,ward:seals,regional:seals,pact:seals,second:seals})[j.kind];
      const posted=s.contracts.find(c=>c.worldJob?.token===j.token);
      const busy=Game.worldBusy(j.token);
      if(busy&&posted&&!Game.worldMatch(j,posted.worldJob))continue;
      const fee=j.fee?Game.expeditionCost({worldJob:j,province:j.p}):0;
      dest.append(el('div',{class:'career-book'},el('strong',{text:j.title}),
        note(PROVINCES[j.p].name+(j.duration?' · '+j.duration+'계절':'')+(fee?' · '+fee+'금':'')+' · '+j.desc),
        el('button',{class:'btn small',text:posted?'게시 취소':busy?'출격 중':'의뢰 게시',disabled:busy&&!posted,
          onclick:()=>posted?Game.cancelWorldJob(posted.id):Game.postWorldJob(j)})));
    }
    section('news','대륙 연대기',...b.news);
  }

  T.contracts = (root) => {
    const s = Game.state;
    if (trialFilter && (!Game.capTrialOn() || !Game.capTrialKeys().includes(trialFilter))) trialFilter = null;
    if (s.ledger?.era?.crisis) root.append(el('button',{class:'btn small warn',onclick:()=>UI.setTab('facilities')},'재난 구호 · '+s.ledger.era.crisis.until+'년차까지 › 시설'));
    const tf = trialFilter, tfHits = tf ? trialHits(tf) : null;
    root.append(el('div', { class: 'panel-head' },
      el('h2', { text: '의뢰' }),
      el('span', { class: 'muted small', text: '전쟁은 높은 보수, 괴물·치안은 즉시 귀환과 명성 획득에 유리합니다.' }),
      Game.sponsorOpen() ? el('button', { class: 'btn small', 'data-fkey': 'sponsor', onclick: () => openSponsor() }, '작전 후원') : null));
    if(Game.yearTurns&&s.ledger&&Game.battleMode())worldOffice(root,s);
    const standings=el('div');
    rivalStandings(standings);
    let match;
    if (Game.yearTurns && s.ledger) {
      const contest = s.contracts.find(c=>Game.rivalOffer(c)), board=s.rivalry;
      if (contest) {
        const o=board.offer, t=board.teams[o.team], task=QUEST_TYPES[t.specialty].name;
        match=ledgerFold('match',t.name+'과 수주 경쟁 · '+(o.reserved?'우선 수주':'+'+o.bonus+'금'));
        root.append(match);
        match.append(standings);
        match.append(el('div',{class:'card rival-match'},
          el('b',{text:t.name+' 대장 '+t.chief+' · '+task+' 거래처 수주 경쟁'}),
          el('div',{text:contest.title+(o.reserved?' · 추가 보수 양보':' · 성공 시 +'+o.bonus+'금')}),
          el('div',{class:'small warn',text:o.reserved?'연말까지 우선 수주권을 확보했습니다. 해를 넘기면 상대가 선점합니다.':'경쟁 표시가 붙은 다른 의뢰를 '+(o.remaining??2)+'건 더 처리하거나 해를 넘기면 '+t.name+'이 선점합니다.'}),
          el('div',{class:'small',text:'향후 3년간 주민 '+task+' 신규 보수 · 확보 +20% / 실패·선점 −20%. 상대가 수주하면 숙련 지원자에게도 접근합니다.'}),
          o.reserved?null:el('button',{class:'btn small guard',onclick:()=>UI.confirmBox('추가 '+o.bonus+'금을 포기하고 연말까지 선점을 막을까요?',()=>Game.reserveBid(contest.id))},'우선 수주 입찰'),
          el('button',{class:'btn small',onclick:()=>openDispatch(contest)},'출격하기')));
      }
      if(board?.history.length) root.append(el('p',{class:'small',text:board.history[0]}));
      for(const [key,m] of Object.entries(board?.markets||{})) if(m.until>=s.day)
        root.append(el('div',{class:'small '+(m.won?'good':'warn'),text:QUEST_TYPES[key].name+' · '+(m.won?'우리 길드 +20%':board.teams[m.team].name+' 우선 계약 −20%')+' · '+m.until+'년차까지'}));
      for(const p of s.scout?.list||[]) if(p.rival?.team!=null && p.until===s.day)
        root.append(el('button',{class:'btn small',onclick:()=>UI.setTab('recruit')},p.rival.name+'에서 '+p.name+' 영입 시도 · 올해 마감 › 접수대'));
      if(Game.battleMode()) {
        strategyBoard(root,s);
        const feud=s.feud;
        if(Game.feudValid(feud)){
          const panel=el('div',{class:'card ruin-board'},el('b',{text:'왕국 영지전 · '+Game.feudText()}),
            el('p',{class:'small',text:feud.end+'년차 결판 · '+Game.feudLevy()+'곳의 병력이 왕국 공세에서 이탈했습니다. 승리한 귀족이 이 땅을 다스립니다. 왕국 소속은 유지됩니다.'}));
          const posted=s.contracts.find(c=>c.feudId===feud.start);
          if(s.missions.some(m=>m.contract.feudId===feud.start))panel.append('지원 부대 출전 중');
          else if(posted)panel.append(el('button',{class:'btn small',onclick:()=>openDispatch(posted)},posted.title));
          else if(Game.provinceOpen(feud.p)&&Game.willHire('crown')){
            for(const side of [feud.a,feud.b])panel.append(el('button',{class:'btn small',
              onclick:()=>UI.confirmBox(side+' 편으로 의뢰를 게시하면 상대편을 선택할 수 없습니다.',()=>{
                const c=Game.postFeud(side);if(c)openDispatch(c);
              })},side+' 지원'));
          }else panel.append('해당 지역 개방 및 왕국 고용 가능 시 참전');
          root.append(panel);
        }
        const raids=el('div',{class:'card ruin-board'});
        raids.append(el('b',{text:'대형 몬스터 공격대'}),
          el('div',{class:'small muted',text:'토벌 종류별 연 1회 · 즉시 귀환 · 부족한 인원은 지원군이 채웁니다. 실패해도 올해 기회는 소진됩니다.'}));
        for(const key of [30,50,'ancient','calamity']){
          const r=Game.monsterRaidPlan(key);
          if(!r) continue;
          const a=r.active||r;
          const size=r.size,label=r.label+' · '+size+'인';
          raids.append(el('div',{class:'row'},
            enemyEmblem(a.enemy,36),
            el('div',{class:'grow'},el('b',{text:label+' · '+a.enemy}),
              el('div',{class:'small',text:PROVINCES[a.province].name+' · ★'+r.level+' · 최대 '+r.slots+'부대 · '+(key!==size?'S':size===50?'A':'B')+'등급 권장'}),
              s.ledger.contest?.enemy===a.enemy&&!r.done&&!s.ledger.contest.done?
                el('div',{class:'small warn',text:s.ledger.contest.team+' · 가을 선점 시도'}):null,
              el('div',{class:'small',text:'소재 · '+Game.partNames[a.enemy]+' → '+Game.designs[Game.partDesign(a.enemy)][1]}),
              raidGuidance(a.enemy, size)),
            r.done?el('span',{class:'chip muted',text:s.ledger.contest?.taken&&s.ledger.contest.key===key?s.ledger.contest.team+' 선점':'올해 종료'}):
            el('button',{class:'btn small','data-fkey':'raid-'+key,onclick:()=>{
              if(!r.active && !Game.postMonsterRaid(key)) return;
              const c=Game.state.contracts.find(q=>(q.raidTier||q.raidSize)===key);
              if(c) openDispatch(c);
            }},'출격 준비')));
        }
        const expeditions=el('div',{class:'expedition-index'});
        if(match) expeditions.append(match);
        const hunt=ledgerFold('hunt','토벌 · 대토벌');
        hunt.append(raids);
        expeditions.append(hunt);
        root.append(expeditions);
        const r=Game.ruinPlan(), active=s.contracts.find(c=>c.ruin), wait=r.until>s.day;
        const panel=el('div',{class:'card ruin-board'});
        panel.append(el('div',{class:'warn small',text:'고난도 원정 ★10~14 · 길드 등급에 따라 난이도가 낮아지지 않습니다.'}));
        if(active) panel.append(el('b',{text:active.title}),rivalBrief(active),
          el('button',{class:'btn small',onclick:()=>openDispatch(active)},'원정 출격 준비'));
        else {
          panel.append(el('b',{text:PROVINCES[r.p].name+' · '+r.theme+' '+(r.step+1)+'/5 · 누적 정복 '+r.completed+'회'}),
            el('div',{class:'small',text:'지도 복원 → 해독사 호위 → 봉인 또는 보물고 → 회랑 방어 → 수호자 격파'}),
            el('div',{text:r.step===2?'인장을 봉인에 쓰거나 보물고를 열 수 있습니다.':r.story}),
            el('div',{class:'small muted',text:'연 1단계 · 실패 시 진척 유지 · 최종 격파 시 최고 등급 장비 '+(r.step<3?'2~3':r.count)+'개 · 서로 다른 부위, 기본 보너스 +15%'}));
          if(wait) panel.append(el('div',{class:'warn',text:r.until+'년차부터 재개 가능'}));
          else for(const route of r.step===2?['seal','treasure']:['advance']) {
            const next=Game.ruinPlan(route);
            const label=next.name+' ★'+next.level+(r.step===2?(next.risky?' · 수호자 ★14 / 장비 3개':' · 수호자 ★13 / 장비 2개'):'');
            panel.append(el('button',{class:'btn small',onclick:()=>UI.confirmBox(next.story+' 「'+label+'」 의뢰를 게시할까요?',()=>Game.postRuin(route))},label));
          }
        }
        const vault=ledgerFold('vault','유적 탐사 · 왕묘 '+(r.step+1)+'/5');
        vault.append(panel);
        expeditions.append(vault);
      }
      GuildChapters.regions(root,s.ledger);
    }
    if(!match && standings.childElementCount) root.append(standings);
    regionalBoard(root);
    // D44-2: 빠른 거르기 (결전·이야기도 같은 기준 — 거르기만, 결과는 재지 않는다)
    const base = tfHits || s.contracts;
    const isShort = (c) => Game.yearDuration(c, c.days) <= 1, isGo = (c) => goCompanies(c).length > 0 && (!Game.expeditionCost(c)||s.gold>=Game.expeditionCost(c));
    const shown = base.filter((c) => (!quick.instant || Game.instantContract(c)) && (!quick.short || isShort(c)) && (!quick.go || isGo(c)));
    const qBtn = (k, label, n) => el('button', { class: `btn small${quick[k] ? ' primary' : ''}`, type: 'button', 'aria-pressed': String(quick[k]), 'data-fkey': `quick-${k}`,
      onclick: () => { quick[k] = !quick[k]; Game.emit(); } }, `${label} ${n}건`);
    if (s.contracts.length) root.append(el('div', { class: 'quick-filter row-inline', role: 'group', 'aria-label': '의뢰 빠르게 거르기' },
      Game.yearTurns ? qBtn('instant','즉시 귀환',base.filter(c=>Game.instantContract(c)).length) : null,
      qBtn('short', '즉시·1계절 의뢰', base.filter(isShort).length), qBtn('go', '출격 가능', base.filter(isGo).length),
      quick.go ? el('span', { class: 'small muted', text: '부대와 원정비 기준 · 권장 인원 제외' }) : null,
      quick.short ? el('span', { class: 'small muted', text: '카드의 기본 소요 기준 — 실제 날 수는 편성에 따라 달라질 수 있습니다' }) : null));
    const groups = [
      ['특별', shown.filter((c) => c.campaign || c.story || c.boss || c.capStory)],
      ['세력 분쟁', shown.filter((c) => !c.campaign && !c.story && !c.boss && !c.capStory && c.cat !== 'monster')],
      ['괴물·치안', shown.filter((c) => Game.monsterBoardCard(c))],
    ];
    if (tf) {
      const C = CAPTAINS[tf], sp = Game.capTrialSpec(tf);
      root.append(el('div', { class: 'trial-filter small', role: 'status' },
        // L10 T4: 넓힘 뒤 셈(capTrialHitAtReturn)은 카드의 기본 소요(c.days)로 귀환일을 잡는다 — 실제 소요는 용병단·세력 혜택으로 달라짐 (contractDays)
        el('span', {}, el('b', { text: `${C.name}의 ${sp ? Game.capTrialName(sp) : '시험'}` }), ` — 지금 보내 이기면 셀 의뢰만 보는 중 · 기본 소요 기준 ${tfHits.length}건${tfHits.length ? ' · 편성한 뒤 귀환 날짜를 다시 확인하세요' : ''}`, tfHits.length ? null : el('span', { class: 'warn', text: ' (지금 0건 — 내일 게시판이 바뀌거나 시험이 넓혀지면 생길 수 있습니다)' })),
        sp ? el('span', { class: 'muted', text: `조건: ${Game.capTrialText(tf, true)}` }) : null,   // UIB2 (Q123 #6)
        // Q82: 칩 없는 의뢰가 이 목록에 있을 때만 한 줄 — 이미 넓어진 첫 시험(relaxOnly)이면 「넓어진 시험」 글,
        // 아직 안 넓어진 첫 시험이 귀환 전에 넓혀져 셀 의뢰(capTrialHitAtReturn, last 아님)면 그 사정을 적는다 (trialChip 은 둘 다 칩을 붙이지 않음)
        (() => {
          const noChip = tfHits.filter((c) => !trialChipFor(c, tf));
          if (!noChip.length) return null;
          return el('span', { class: 'muted trial-relaxed-note', text: sp && sp.relaxed
            ? '넓어진 시험은 게시판 칩 없이도 셈 — 여기 보이는 의뢰는 모두 셈'
            : `칩 없는 ${noChip.length}건은 돌아오기 전에 시험이 넓혀져 셈 (귀환일 예정 — 출격 준비 창에서 확인)` });
        })(),
        el('button', { class: 'btn small', 'data-fkey': 'trial-filter-off', onclick: () => { trialFilter = null; Game.emit(); } }, '모든 의뢰 보기')));
    }
    // 보낼 용병단이 하나도 없다 (주인 결정 7: 한 부대 길드는 60~120일의 절반 넘게 귀환만 기다린다 — Q16, stage3_notes.md 「One-company polish」)
    const waiting = Game.waitingForReturn();
    if (waiting) {
      root.append(el('p', { class: 'small muted wait-hint' }, waitHint()));   // Q67: 글 + 시설 탭 링크
      if (!s.pendingReports.length && !s.reportSlot) root.append(idleBox());   // D44-1·3 (아직 보지 않은 보고서가 있으면 금고 값을 미리 보이지 않게 뺀다)
    }
    if (!s.contracts.length) {
      root.append(el('p', { class: 'empty', text: '새 의뢰는 날마다 올라옵니다. 그동안 승급·시설 증축을 살펴보세요.' }));
      if (!waiting && !s.pendingReports.length && !s.reportSlot) root.append(idleActs(Game.paydayForecast(undefined, s.gold)));
    }
    else if (tf && !tfHits.length) root.append(el('p', { class: 'empty', text: '지금 게시판에는 이 시험에 셀 의뢰가 없습니다.' }));
    else if (!shown.length) root.append(el('p', { class: 'empty', text: '고른 조건에 맞는 의뢰가 지금 없습니다. 위 단추를 다시 누르면 모두 보입니다.' }));
    const sections=[];
    groups.forEach(([name, list]) => {
      if (!list.length) return;
      const heading=el('h3',{class:'group-title'});
      const grid=el('div',{class:'grid'},list.map(contractCard));
      const keys=list.map(c=>[c.title,PROVINCES[c.province]?.name,FACTIONS[c.issuer]?.name,
        FACTIONS[c.target]?.name,QUEST_TYPES[c.type]?.name,c.enemy].join(' ').toLowerCase());
      sections.push({name,heading,grid,keys});
      root.append(heading,grid);
    });
    const filters=root.querySelector('.quick-filter');
    if(filters){
      const count=el('span',{class:'small muted',role:'status'});
      const search=el('input',{type:'search',class:'ledger-search',placeholder:'의뢰명 · 지역 · 세력',
        'aria-label':'의뢰명, 지역, 세력 검색','data-fkey':'quest-search',value:quick.query});
      function filterBoard(){
        quick.query=search.value;
        const q=quick.query.trim().toLowerCase();
        let total=0;
        for(const {name,heading,grid,keys} of sections){
          let n=0;
          keys.forEach((k,i)=>{
            const hit=k.includes(q);
            grid.children[i].hidden=!hit;
            if(hit)n++;
          });
          heading.hidden=grid.hidden=!n;
          heading.textContent=name+' ('+n+')';
          total+=n;
        }
        count.textContent=total?'표시 '+total+'건':'일치하는 의뢰 없음';
      }
      search.addEventListener('input',filterBoard);
      filters.append(search,count);
      filterBoard();
    }
    const missions = s.missions;
    if (missions.length) {
      root.append(el('h3', { class: 'group-title', text: `진행 중 (${missions.length})` }));
      root.append(el('div', { class: 'list' }, missions.map((mi) => el('div', { class: 'row' },
        mi.units.map((u) => { const co = Game.company(u.companyId); return co ? companyFlag(co) : null; }),
        el('div', { class: 'grow' }, el('div', { text: mi.contract.title }), el('div', { class: 'small muted', text: PROVINCES[mi.contract.province].name })),
        el('span', { class: 'tag tag-quest', text: `${Game.tripTime(Game.turnsLeft(mi))} 후 귀환` })))));
    }
  };

  // 작전 후원 (Game.sponsorOperation): 고를 작전 목록과 난이도. 안쪽 단계(우세·백중·열세)는 그대로 쓰고 화면에는 쉬움·보통·어려움으로만 (주인 12-03 예상 전황 뺌)
  const SPONSOR_LABEL = { 3: '쉬움', 2: '보통', 1: '어려움' };
  function openSponsor(band = 3, rows = Game.sponsorOptions()) {
    const s = Game.state;
    const list = rows.filter((r) => r.bands[band]).map((r) => {
      const o = r.bands[band];
      return el('div', { class: 'row' },
        el('div', { class: 'grow' },
          el('div', { class: 'parties' }, factionTag(r.issuer), el('span', { class: 'small muted', text: '대' }), factionTag(r.target)),
          el('div', { class: 'small', text: `${QUEST_TYPES[r.type].name} · ${PROVINCES[r.province].name} · ★${o.level}` }),
          effectPreview(o.card)),
        el('button', { class: 'btn small primary guard', disabled: s.gold < o.fee ? 'disabled' : null,
          onclick: () => { if (Game.sponsorOperation(o)) UI.closeModal(); } }, icon('coin'), ` ${goldNum(o.fee)} 후원`));
    });
    UI.openModal(el('div', {},
      el('h2', { text: '작전 후원' }),
      el('p', { class: 'muted small', text: '금화를 내고 세력의 작전을 게시판에 올립니다. 보상은 없고, 이기면 의뢰 세력의 평판이 오르고 상대 영지의 장악도가 떨어집니다. 영지는 넘어가지 않습니다. 난이도는 지금 길드의 용병단을 기준으로 고릅니다.' }),
      el('div', { class: 'row-inline' }, SPONSOR_BANDS.map((b) => el('button', { class: `btn small ${b === band ? 'primary' : ''}`, 'aria-pressed': String(b === band),
        onclick: () => openSponsor(b, rows) }, el('b', { class: BAND_CLASS[b], text: SPONSOR_LABEL[b] })))),
      list.length ? el('div', { class: 'list' }, list) : el('p', { class: 'muted small', text: '지금은 고를 수 있는 작전이 없습니다.' }),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '닫기', onclick: UI.closeModal }))));
  }

  // 전투 모드: 예상 전황(압도~무모)·성공률을 보여 주지 않는다 (주인 12-03). 의뢰는 난이도 ★·권장 인원, 용병단은 인원·평균 레벨만 — 판단은 플레이어가 한다.
  // BAND_CLASS 는 작전 후원 난이도 단추 색에만 남는다.
  const BAND_CLASS = ['c-worst', 'c-bad', 'c-mid', 'c-good', 'c-great'];
  function storyRequirement(c) {
    const key = c.story.hero;
    const m = Game.state.mercs.find((member) => member.hero === key);
    const reason = !m || m.companyId == null ? '배속 필요'
      : m.status === 'quest' ? '귀환 대기' : m.status === 'injured' ? '회복 필요' : '출격 편성에 포함 필요';
    return el('span', { class: 'bad small', text: `${HEROES[key].name} ${reason}` });
  }
  // 의뢰 카드의 파견 안내 (전투 모드): 보낼 용병단이 없거나, 이야기 영웅이 빠졌거나, 모두 탈진일 때만
  function dispatchNote(c, freeCount, manualOnly) {
    if (c.story) {
      const m = Game.state.mercs.find((x) => x.hero === c.story.hero);
      if (!m || m.companyId == null || m.status !== 'idle') return el('div', {}, storyRequirement(c));
    }
    if (!freeCount) return el('div', { class: 'muted', text: '보낼 용병단 없음' });
    return manualOnly ? el('div', { class: 'small warn', text: EXHAUSTED_DISPATCH }) : null;
  }
  // 카드와 추천 편성에서 같은 출격 단원 기준으로 계산한다.
  function battleStrength(c, us) {
    try { return c ? Stats.strength(Game.muster(c, us)) : null; } catch { return null; }
  }
  // 출격 전력 한 줄: 인원·평균 레벨·전력 점수 (직속은 고른 단원, 외부는 그 용병단 수준). 예상이 아니라 우리 쪽 세기만 (주인 12-03)
  function strengthText(us, c) {
    const { allMembers, ext } = Game.unitParts(us);
    const head = allMembers.length + ext.reduce((a, co) => a + co.size, 0);
    const lv = allMembers.reduce((a, m) => a + m.level, 0) + ext.reduce((a, co) => a + co.level * co.size, 0);
    if (!head) return '—';
    const pw = battleStrength(c, us);
    return `${head}명 · 평균 Lv.${Math.round(lv / head * 10) / 10}${pw != null ? ` · 전력 ${pw}` : ''}`;
  }
  // D47: 인원이 셋이 안 되는 외부 용병단 — 전투에는 Game.extFieldSize(3)명이 서지만 권장 인원·대성공 셈에는 그 용병단의 지금 인원만 들어간다 (규칙 그대로, 보이기만).
  // 전투 판만 (굴림 판은 편성을 세우지 않는다)
  const extShort = (co) => Game.battleMode() && !co.own && Game.extFieldSize(co) > co.size;
  const extShortTip = (co) => `「${co.name}」 지금 ${co.size}명 — 전투에는 ${Game.extFieldSize(co)}명이 서지만, 권장 인원(대성공 조건)에는 ${co.size}명만 셉니다`;
  // D47: 출격 창의 인원 줄 — 권장 인원에 세는 직속·외부와, 따로 합류하는 아군 지원 부대(room — 실제 편성의 지원 부대 수, openDispatch supportRoom)를 나눠 적는다
  function headsLine(us, room) {
    const { allMembers, ext } = Game.unitParts(us), extN = ext.reduce((a, co) => a + co.size, 0);
    if (!ext.length && room <= 0) return null;
    return `보내는 인원 ${allMembers.length + extN}명 (직속 ${allMembers.length}${ext.length ? ` + 외부 ${extN}` : ''})${room > 0 ? ` · 아군 지원 ${room}부대는 남은 자리에 따로 합류 (권장 인원에 넣지 않음)` : ''}`;
  }

  // Q79: 파견 창의 직속 용병단 한 줄 — 숫자가 경고와 같은 뜻이 되게: 자동 선택(탈진 빼고 — defaultDispatchMembers) / 직접 고를 수 있는 수 (대기 중 — availableMembers).
  // why: 빠진 단원과 까닭·돌아오는 날 (부상 — Game.injuryBackDay, 탈진 — Game.restBackDay: 오늘 회복 식 그대로 잰 「예정」, 출격 중)
  function ownPickLine(co, avail, c) {
    const s = Game.state, all = Game.members(co), auto = defaultDispatchMembers(c, avail), n = avail.length, a = auto.length;
    const text = !n ? `출격 가능 0/${all.length}명` : a === n ? `출격 가능 ${n}/${all.length}명`
      : !a ? `자동 선택 0명 · 직접 고르면 ${n}명 (모두 탈진)` : `자동 선택 ${a}명 · 직접 고르면 ${n}명 (탈진 ${n - a}명)`;
    const out = [];
    all.filter((m) => !avail.includes(m)).forEach((m) => {
      if (m.status === 'injured') { const d = Game.injuryBackDay(m); out.push(`${m.name} 부상${d ? ` — ${d}일차 복귀 예정` : ''}`); }
      else if (m.status === 'quest') out.push(`${m.name} 출격 중`);
    });
    // Q97-4: 회복까지 남은 날이 같은 탈진 단원이 둘 이상이면 한 줄로 묶고 이름은 그 아래 짧게 (「5명 탈진 · 1일 쉬면 모두 회복」 / 「에단·리코·…」). 하나뿐이면 예전 꼴
    const groups = new Map();
    avail.filter((m) => !auto.includes(m)).forEach((m) => { const k = Game.restTurns(m); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); });
    const tiredLines = [];
    groups.forEach((ms, k) => {
      if (ms.length < 2) { out.push(`${ms[0].name} 탈진${k ? ` — ${Game.tripTime(k)} 쉬면 풀림` : ''}`); return; }
      tiredLines.push({ head: `${ms.length}명 탈진${k ? ` · ${Game.tripTime(k)} 쉬면 모두 회복` : ''}`, names: ms.map((m) => m.name).join('·') });
    });
    return { text, cls: n && !a ? 'warn' : 'muted', tired: a < n, why: out.length ? `빠진 단원: ${out.join(' · ')}` : '', tiredLines };
  }

  // 불러오기와 새 게임은 상태 객체를 교체한다. 첫 출격 창에서 이전 판의 기록을 비운다.
  const lastPick = new Map();
  const pickSessions = new WeakSet();

  // 파견 창: 용병단 고르기 (결전이면 여러 개), 직속 용병단은 출격 단원 고르기
  function finalGuidance(c){
    const p=Game.finalPattern(c);
    return el('div',{class:'small raid-roles'},
      el('b',{text:p.field+' · '+p.name}),
      ...[p,...p.phases].map(({skill,hint},i)=>el('div',{text:['경계','격노 60%','폭주 25%'][i]+' · '+skill.name+' — '+hint})),
      Game.frontRescue(c)?el('div',{text:'퇴각로 확보 · 재패배 시 일반 부상 위험 −'+Math.round(Game.frontRescue(c)*100)+'% · 회복 기간 단축'}):null,
      ...(c.endgame.slot===4?[
        el('div',{class:'warn',text:'점령지 '+p.held+'곳 · 합류 재해 '+p.joined+'개 · 체력 +'+ +(100*p.threat).toFixed(2)+'% · 공격력 +'+ +(50*p.threat).toFixed(2)+'%'}),
        el('div',{text:'참전 장군 · '+(Game.finalGenerals(c).map(u=>u.named).join(', ')||'없음')})
      ]:[el('div',{text:'전선마다 다른 부대가 필요합니다. 돌파한 부대는 수장전에서 다시 합류합니다.'})]));
  }
  function armyLabel(c) {
    if(c.endgame)return '최종 결전 · '+(4-Game.kingsOpen(c.target).length)+'/4 전선 돌파 · '+c.raidSize+'인 · 대장 포함 직속 '+Game.dispatchSlots(c)+'개 부대 필수';
    if(c.raidSize) return c.raidSize+'인 공격대 · 대형 몬스터 1마리 · 최대 '+Game.dispatchSlots(c)+'부대';
    const n=Game.armySize(c);
    return n+' 대 '+(c.operation?.cleared.includes('reserves')?'최대 '+n+' · 적 증원 차단':n);
  }
  function openDispatch(c,back) {
    const s = Game.state;
    if (!pickSessions.has(s)) { lastPick.clear(); pickSessions.add(s); }
    const pickKeyName = c.raidSize ? 'raid-'+c.enemy : c.campaign ? 'campaign' : c.type;
    if(s.lastOrders?.[pickKeyName]!=null){
      const saved=GuildChapters.lastFormation(s.lastOrders[pickKeyName],c);
      if(saved.length)lastPick.set(pickKeyName,saved);
      else lastPick.delete(pickKeyName);
    }
    const slot={value:0};
    const battle = Game.battleMode();
    const slots = Game.dispatchSlots(c); // 일반 의뢰 1개, 결전 2~3개 (직속·외부 합쳐 최대 MAX_DISPATCH)
    const sel = new Map(); // companyId -> Set(memberIds) | true
    const comps = s.companies.filter((co) => !co.missionId && Game.canDeployFrom(co,c));
    const defaultMembers = (co) => new Set(defaultDispatchMembers(c, Game.availableMembers(co)).map((m) => m.id));
    // 이야기 의뢰: 특별 용병이 있는 용병단을 자동 선택
    if (c.story) {
      const co = comps.find((x) => x.own && Game.availableMembers(x).some((m) => m.hero === c.story.hero));
      if (co) sel.set(co.id, defaultMembers(co));
    }
    const listBox = el('div', { class: 'pick-list' });
    const memberBox = el('div', {class:'dispatch-roster'});
    const manifest=el('div',{class:'march-strip','aria-live':'polite'});
    const fee=Game.expeditionCost(c),fine=Game.assaultPenalty(c);
    const field=(label,value,alert=false)=>el('div',{},el('span',{text:label}),el('strong',{class:alert?'alert':'',text:value}));
    const summary = el('div', { class: 'dispatch-summary' });
    const go = el('button', { class: 'btn primary guard', text: '출격!' });   // Q83: .guard — 손가락이 단추 밖에서 닿은 탭은 무시 (js/ui.js TouchGuard)

    // 고른 용병단 수 / 한 전장의 최대 (결전). UIB2 (Q123 #3): 최종 결전은 이 줄을 대진표 아래 — 「출격!」 바로 위로 옮긴다 (다른 결전은 그대로)
    const slotLine = (us) => (us.length && slots > 1 ? el('div', { class: `small ${us.length >= slots ? 'warn' : 'muted'} slot-line`, text: `용병단 ${us.length}/${slots}개${us.length >= slots ? ' · 더 보내려면 하나를 빼야 합니다' : ''} (한 전장에 아군 부대는 최대 ${c.endgame ? slots : c.kings ? KINGS_SLOTS : MAX_DISPATCH}개${c.kings ? ' — 직속 용병단만, 보낸 순서대로 간부와 각개 전투' : ''})` }) : null);
    // UIB2 (Q123 #3): 최종 결전 — 아직 출격 중인 직속 용병단과 귀환 예정일 (출격할 때 정해진 mission.returnDay, 위 막대 「n일 뒤 귀환」과 같은 값). 기다리라는 권유는 적지 않는다
    const ownOutLine = () => {
      const out = Game.ownCompanies().filter((co) => co.missionId).map((co) => { const mi = s.missions.find((x) => x.id === co.missionId); return mi ? { name: co.name, day: Game.turnsLeft(mi) } : null; })
        .filter(Boolean).sort((a, b) => a.day - b.day);
      return out.length ? el('div', { class: 'small muted own-out', text: `출격 중인 직속: ${out.map((o) => `「${o.name}」 ${Game.tripTime(o.day)} 후`).join(' · ')} 귀환 예정` }) : null;
    };
    const plans=new Map(), directives=new Map(), deployments=new Map();
    const units = () => [...sel.entries()].map(([id, v]) => (v === true ? { companyId: id } : { companyId: id, memberIds: [...v], ...(directives.has(id)?{directive:directives.get(id)}:{}), ...(plans.has(id)&&Object.keys(plans.get(id)).length?{plan:plans.get(id)}:{}), ...(deployments.has(id)?{deployment:deployments.get(id)}:{}) }))
      .filter((u) => !u.memberIds || u.memberIds.length);
    // Q104: 따로 합류하는 아군 지원 부대 수. 사천왕 결전은 지원 부대 없음 (kingsSpec)
    // Q120 F1: 빈 자리 셈(groupsN − 보낸 용병단 수)이 아니라 실제 출격과 같은 편성(Game.muster)의 지원 부대를 센다 — 명소의 원군과 편승 영웅 부대가
    //  따로 서면 둘 (js/muster.js 규칙 그대로, 여기서는 세기만). 편성을 못 세우면 예전 빈 자리 셈
    const supportRoom = (us) => {
      if (c.kings) return 0;
      try { return Game.muster(c, us).groups.filter((g) => g.side === 0 && g.kind === 'support').length; }
      catch (e) { return Math.min(3, c.campaign || c.final || c.boss || c.level >= 5 ? 3 : 2) - us.length; }
    };

    function toggle(co) {
      if (sel.has(co.id)) sel.delete(co.id);
      else {
        if (slots === 1) sel.clear();
        if (sel.size >= slots) return UI.toast(`이 의뢰에는 용병단을 ${slots}개까지만 보낼 수 있습니다. 다른 용병단을 먼저 빼세요.`);
        sel.set(co.id, co.own ? defaultMembers(co) : true);
      }
      refresh();
    }

    // 키보드: 하나만 고르는 의뢰는 라디오 묶음(화살표로 이동·선택), 여러 개면 체크박스. Space/Enter 로 켜고 끈다.
    const single = slots === 1;
    listBox.setAttribute('role', single ? 'radiogroup' : 'group');
    listBox.setAttribute('aria-label', single ? '보낼 용병단 (하나)' : `보낼 용병단 (최대 ${slots}개)`);
    // 사천왕 결전은 직속 용병단만 (Game.dispatch 가 외부를 받지 않는다 — 시안 §4.1): 외부는 고를 수 없게 잠근다
    const KINGS_EXT = '최종 결전에는 직속 용병단만 보낼 수 있습니다.';
    const extRefusalOf = (co) => (c.kings ? KINGS_EXT : Game.extRefusal(co, c));
    const lockedOf = (co) => !!((!co.own && extRefusalOf(co)) || (co.own && !Game.availableMembers(co).length));
    // 수동 선택과 달리 자동 편성에는 탈진한 단원을 넣지 않는다.
    function eligible(co, saved) {
      if (!co || !comps.includes(co) || co.missionId || lockedOf(co)) return null;
      if (!co.own) return { companyId: co.id };
      const ids = Game.availableMembers(co).filter((m) => m.fatigue < 80 && (!saved || saved.memberIds?.includes(m.id))).map((m) => m.id);
      return ids.length ? { companyId: co.id, memberIds: ids } : null;
    }
    function fillPick(restore) {
      const choices = restore
        ? lastPick.get(pickKeyName).map((u) => eligible(Game.company(u.companyId), u)).filter(Boolean)
        : comps.map((co) => eligible(co)).filter(Boolean);
      if (!restore) {
        const power = new Map(choices.map((u) => [u, battle ? (battleStrength(c, [u]) ?? -1) : Game.unitsPower(c, [u])]));
        choices.sort((a, b) => power.get(b) - power.get(a));
      }
      if (c.story) {
        const i = choices.findIndex((u) => u.memberIds && !Game.storyHeroMissing(c, [u]));
        if (i < 0) return UI.toast(restore ? '지난 편성을 지금은 쓸 수 없습니다' : '이야기 영웅이 지금 출격할 수 없습니다.');
        choices.unshift(...choices.splice(i, 1));
      }
      if (!choices.length) return UI.toast(restore ? '지난 편성을 지금은 쓸 수 없습니다' : '지금 보낼 수 있는 용병단이 없습니다.');
      sel.clear();
      if(restore){deployments.clear();directives.clear();plans.clear();}
      for (const u of choices.slice(0, slots)){
        const id=u.companyId;
        sel.set(id,u.memberIds?new Set(u.memberIds):true);
        if(!restore||!u.memberIds)continue;
        const past=lastPick.get(pickKeyName).find(v=>v.companyId===id);
        if(past.deployment && Game.armySize(c))deployments.set(id,past.deployment);
        if(past.directive && (Object.hasOwn(Game.fieldOrders,past.directive) || (c.raidSize&&Object.hasOwn(Game.raidOrders,past.directive))))directives.set(id,past.directive);
        if(past.plan)plans.set(id,Game.cleanPlan(past.plan,c));
      }
      if(restore && lastPick.get(pickKeyName).some(u=>!sel.has(u.companyId)||u.memberIds?.some(id=>!sel.get(u.companyId)?.has?.(id))))
        UI.toast('현재 출격 가능한 부대와 단원만 복원했습니다.');
      refresh();
      if (!restore) UI.toast(`추천 편성: 용병단 ${sel.size}개를 골랐습니다`);
    }
    const pickActions = el('div', { class: 'pick-actions' },
      el('button', { type: 'button', class: 'btn small guard', text: '추천 편성', onclick: () => fillPick(false),
        title: '지금 보낼 수 있는 용병단 가운데 전력이 높은 순으로 칸을 채웁니다. 탈진한 단원은 넣지 않습니다.' }),
      lastPick.has(pickKeyName) ? el('button', { type: 'button', class: 'btn small guard', text: '지난 편성', onclick: () => fillPick(true) }) : null);

    const focusKey = (key) => { const t = document.querySelector(`.dispatch [data-fkey="${key}"]`); if (t) t.focus(); };
    function pickKey(e, co) {
      if (e.target !== e.currentTarget) return;   // Q86: 카드 안 「?」 단추의 키는 그 단추의 것 (고르기·이동 아님)
      // 라디오는 키보드로 해제되지 않는다 (이미 고른 것은 그대로). 체크박스는 켜고 끈다. 마우스 클릭은 그대로 토글.
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!lockedOf(co) && !(single && sel.has(co.id))) { toggle(co); focusKey(`co-${co.id}`); } return; }
      if (!single) return;
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      const open = comps.filter((x) => !lockedOf(x));
      if (!open.length || (!dir && e.key !== 'Home' && e.key !== 'End')) return;
      e.preventDefault();
      const i = open.indexOf(co);
      const target = e.key === 'Home' ? open[0] : e.key === 'End' ? open[open.length - 1] : open[((i < 0 ? 0 : i) + dir + open.length) % open.length];
      if (!sel.has(target.id)) toggle(target);
      focusKey(`co-${target.id}`);
    }

    function refresh() {
      const active = document.activeElement;
      const keep = active && active.closest && active.closest('.dispatch') && active.dataset.fkey;
      // 라디오 묶음은 Tab 정지점이 하나: 고른 것, 없으면 첫 번째로 고를 수 있는 것
      const tabStop = single ? (comps.find((co) => sel.has(co.id) && !lockedOf(co)) || comps.find((co) => !lockedOf(co))) : null;
      listBox.replaceChildren(...comps.map((co) => {
        const refusal = !co.own && extRefusalOf(co);
        const avail = co.own ? Game.availableMembers(co) : null;
        const disabled = refusal || (co.own && !avail.length);
        const on = sel.has(co.id);
        const u = co.own ? { companyId: co.id, memberIds: [...(on ? sel.get(co.id) : defaultMembers(co))] } : { companyId: co.id };
        const empty = co.own && !u.memberIds.length;
        const pick = co.own ? ownPickLine(co, avail, c) : null;
        // Q86: 「?」 는 진짜 단추(Tab·Enter 로 풀이). 라디오의 이름에 「설명 보기」 가 섞이지 않게 직속 카드는 이름·상태·전력 글로 이름을 붙인다.
        // 하나만 고르는 의뢰는 라디오처럼 「?」 도 Tab 정지점 하나 — 지금 Tab 이 서는 카드의 것만 (부대 → 그 「?」 → 출격 단추 순)
        const pid = `pk-${c.id}-${co.id}`;
        const mark = co.own ? UI.h.tipMark([UI.h.glossTip('cohesion'), pick.tired ? UI.h.glossTip('fatigue') : ''].filter(Boolean).join('\n\n'),
          pick.tired ? `${co.name} 결속도·탈진 설명` : `${co.name} 결속도 설명`) : null;
        if (mark) { mark.dataset.fkey = `tipq-${co.id}`; if (single && co !== tabStop) mark.tabIndex = -1; }
        return el('div', { class: `pick ${on ? 'on' : ''} ${disabled ? 'locked' : ''}`,
          role: single ? 'radio' : 'checkbox', 'aria-checked': on ? 'true' : 'false', 'aria-disabled': disabled ? 'true' : null,
          'aria-labelledby': co.own ? [`${pid}-n`, `${pid}-s`, pick && (pick.why || pick.tiredLines.length) ? `${pid}-w` : null, `${pid}-p`].filter(Boolean).join(' ') : null,
          tabindex: disabled ? '-1' : single ? (co === tabStop ? '0' : '-1') : '0',
          'data-fkey': `co-${co.id}`, 'data-autofocus': co === tabStop || (!single && !disabled && co === comps.find((x) => !lockedOf(x))) ? '' : null,
          onkeydown: (e) => pickKey(e, co),
          onclick: () => { if (!disabled) toggle(co); } },
          co.own ? companyFlag(co) : mini(co.captain.look),
          el('div', { class: 'grow' },
            // Q82: 카드 어디를 탭해도 고르기 (결속도 글을 탭해도 — js/ui.js TapTip). 결속도(와 탈진 단원이 있으면 피로) 풀이는 이름 줄 오른쪽 끝의 작은 「?」:
            // 탭하면 말풍선만 열리고 고르지 않는다. 카드 가운데(둘째 줄)와 겹치지 않도록 첫 줄 끝에 둔다 (360 에서 탈진 줄이 접혀도 가운데 탭은 고르기)
            el('div', { class: co.own ? 'pick-name' : null }, co.own ? el('span', { id: `${pid}-n`, text: co.name }) : co.name, co.own ? mark
              : el('span', { class: 'chip small', text: '외부' })),
            co.own ? el('div', { class: `small ${pick.cls}`, id: `${pid}-s` }, pick.text, ' · ', el('span', { title: UI.h.glossTip('cohesion'), text: `결속도 ${Math.round(co.cohesion)}` }))
              : el('div', { class: `small ${refusal ? 'bad' : 'muted'}`, title: !refusal && extShort(co) ? extShortTip(co) : null, text: refusal || `${co.size}명${extShort(co) ? `(전투 ${Game.extFieldSize(co)}명)` : ''} · 충성도 ${co.loyalty} · 몫 ${co.share}%${co.sympathy === c.target && c.target ? ' · 동조 세력 공격(충성도 하락)' : ''}` }),
            pick && (pick.why || pick.tiredLines.length) ? el('div', { class: 'small muted', id: `${pid}-w` },
              ...pick.tiredLines.map((g) => el('div', { class: 'tired-group' }, el('span', { text: g.head }), el('div', { class: 'tired-names', text: g.names }))),
              pick.why ? el('div', { text: pick.why }) : null) : null),
          // Q104: 이야기 영웅이 빠진 까닭은 아래 요약 칸에 한 번만 (카드마다 같은 글을 되풀이하지 않는다)
          battle ? el('span', { class: 'power', id: `${pid}-p` }, [el('span', { class: 'sr-only', text: '출격 전력 ' }), el('b', { text: disabled || empty || Game.storyHeroMissing(c, [u]) ? '—' : strengthText([u], c) })])
            : el('b', { class: 'power', id: `${pid}-p` }, el('span', { class: 'sr-only', text: '전력 ' }), disabled || empty ? '—' : String(Game.unitsPower(c, [u]))));
      }));
      if (!comps.length) listBox.append(el('div', { class: 'muted small', text: '대기 중인 용병단이 없습니다.' }));

      // 선택된 직속 용병단의 출격 단원
      memberBox.replaceChildren(...[...sel.entries()].filter(([, v]) => v !== true).map(([id, set]) => {
        const co = Game.company(id);
        const labelId = `mp-${c.id}-${id}`;
        return el('div', { class: 'member-pick' },
          battle && Game.yearTurns ? GuildChapters.plan(co,plans,refresh,Game.armySize(c),c.raidSize,true) : null,
          el('div', { class: 'small muted', id: labelId, text: `${co.name} 출격 단원 (눌러서 제외/포함)` }),
          el('div', { class: 'chips', role: 'group', 'aria-labelledby': labelId }, Game.availableMembers(co).map((m) => el('button', {
            type: 'button', role: 'checkbox', 'aria-checked': set.has(m.id) ? 'true' : 'false', 'data-fkey': `m-${m.id}`,
            'aria-label': `${Game.isCaptain(m) ? '용병대장 ' : Game.isAide(m) ? (Game.hasAideKit(m) ? '부관 ' : '대리 부관 ') : ''}${m.name} ${Game.className(m)} 레벨 ${m.level} 피로 ${Math.ceil(m.fatigue)}`,
            title: Game.isCaptain(m) ? `용병대장 ${m.name}` : Game.isAide(m) ? `${Game.hasAideKit(m) ? '부관' : '대리 부관'} ${m.name}` : m.name,
            class: `mchip ${set.has(m.id) ? 'on' : ''} ${m.fatigue >= 80 ? 'tired' : ''}`,
            onclick: () => { if (set.has(m.id)) set.delete(m.id); else set.add(m.id); refresh(); },
          }, chipFace(m.look), el('span',{class:'unit-caption'},
            el('b',{},Game.isCaptain(m)?uiIcon('crown',13,'','♛'):Game.isAide(m)?uiIcon('aide',13,'','◈'):null,m.name+' Lv.'+m.level),
            el('span',{class:'small',text:Game.className(m)}),
            el('span',{class:'small '+(m.fatigue>=80?'bad':m.fatigue>=50?'warn':'muted'),
              text:'피로 '+Math.ceil(m.fatigue)+(m.fatigue>=50?' · '+Game.fatigueState(m).label:'')}))))));

      }));
      const own=units().filter(u=>u.memberIds).map(u=>Game.company(u.companyId));
      if(battle&&Game.yearTurns&&own.length)memberBox.prepend(GuildChapters.orderBoard(c,own,{plans,directives,deployments},refresh,slot));
      const friction = Game.eliteFriction();
      if (friction.power && memberBox.childElementCount) memberBox.prepend(el('div',{class:'small warn',
        text:`예비 포함 정예 ${friction.count}세력 · 길드 전원 전력 −${friction.power}% · 다른 세력 정예끼리 매년 친밀도 −${friction.loss}`}));
      if (keep && document.activeElement !== active) focusKey(keep);

      const us = units();
      const duration=us.length?Game.contractDays(c,us):Game.yearDuration(c,c.days);
      const headCount=us.length?Game.unitsHeadcount(us):0;
      manifest.replaceChildren(
        field('편성 부대',us.length+' / '+slots),
        field('출격 / 권장',headCount+' / '+c.size+'명',headCount<c.size),
        field(us.length?'소요 기간':'기본 소요',duration?Game.tripTime(duration):'즉시 귀환'),
        field('계약 보수',goldNum(c.reward)+'금'),
        field('원정비',fee?goldNum(fee)+'금':'없음',fee>0&&s.gold<fee)
      );
      const missingHero = Game.storyHeroMissing(c, us);
      if (sel.size && !us.length) {
        summary.replaceChildren(...[
          el('div', { class: 'muted', text: '보낼 단원을 직접 고르세요.' }),
          missingHero ? storyRequirement(c) : null,
          deathWarning(c),
          c.final ? ownOutLine() : null,   // UIB2 (Q123 #3)
        ].filter(Boolean));
        go.disabled = true;
        return;
      }
      if (battle) {
        let timeRisk = false;
        try { timeRisk = us.length && !missingHero && Stats.timeRisk(Game.muster(c, us)); } catch (e) { timeRisk = false; }
        const head = us.length ? Game.unitsHeadcount(us) : 0;
        const heads = !missingHero && us.length ? headsLine(us, supportRoom(us)) : null;   // Q120 F1: 편성을 한 번만 세운다
        summary.replaceChildren(...[
          missingHero ? storyRequirement(c)
            : us.length ? el('div', { class: 'forecast-line' }, `난이도 ★${c.level} · 출격 `, el('b', { text: strengthText(us, c) }),
              el('span', { class: `small ${head < c.size ? 'bad' : 'muted'}`, text: ` (권장 ${c.size}명)` }), UI.h.tipMark(sizeTip(), '권장 인원 설명'), el('span', { class: 'small muted', text: ` · ${tripText(c, us)}` }))
              : el('div', { class: 'muted', text: slots>1 ? (c.endgame ? `대장을 포함해 직속 ${slots}개 부대를 고르세요.` : c.kings ? `직속 용병단을 최대 ${slots}개까지 고르세요.` : `용병단을 최대 ${slots}개까지 고르세요. (직속·외부 합계)`) : '용병단을 하나 고르세요.' }),
          // D47: 권장 인원에 세는 직속·외부와 따로 서는 아군 지원 부대를 나눠서. 셋이 안 되는 외부 용병단은 전투에 서는 수와 세는 수를 함께
          heads ? el('div', { class: 'small muted dispatch-heads', text: heads }) : null,
          ...(!missingHero ? Game.unitParts(us).ext.filter(extShort).map((co) => el('div', { class: 'small muted ext-short', text: extShortTip(co) })) : []),
          timeRisk ? el('div', { class: 'small warn time-risk', text: '시간 초과 위험: 적을 제시간에 다 쓰러뜨리지 못할 수 있습니다.' }) : null,
          // Q89 F6: 전투 판도 적대 영지 보정(권장 ×1.2 → 적 편성)이 붙는다 — 숫자 없이 사유만. 사왕 결전·세력 결전 무게의 수도/주도 결전은 닿지 않아 빼고 (Game.hostileFoes)
          (() => { const ow = Game.owner(c.province); return ow && FACTIONS[ow] && Game.hostileFoes(c) ? el('div', { class: 'bad small', text: `${FACTIONS[ow].name} 평판 −50 이하 영지: 적이 더 강합니다.` }) : null; })(),
          dispatchTrialNote(c, us.length ? Game.contractDays(c, us) : Game.yearDuration(c, c.days)),
          deathWarning(c),
          c.final ? null : slotLine(us),
          c.campaign && !c.final && !c.operation?.tried.length ? el('div', { class: 'small warn', text: '이 결전을 맡으면 반대 진영의 제안은 사라집니다.' }) : null,
          ...kingsStageLines(c),
          kingsBracket(c, us),
          ...(c.final ? [slotLine(us), ownOutLine()] : []),   // UIB2 (Q123 #3): 최종 결전은 「출격!」 바로 위에
        ].filter(Boolean));
        go.disabled = !us.length || missingHero ||
          (c.endgame && (us.length!==slots || us.some(u=>!u.memberIds?.includes(Game.leader(Game.company(u.companyId))?.id)))) ||
          (c.invasion&&!us.some(u=>u.memberIds?.includes(Game.leader(Game.company(u.companyId))?.id))) || (Game.expeditionCost(c)>0 && Game.state.gold<Game.expeditionCost(c));
        return;
      }
      const pw = Game.unitsPower(c, us);
      const req = Game.effectiveReq(c);
      const head = Game.unitsHeadcount(us);
      const owner = Game.owner(c.province);
      const hostile = Game.owner(c.province) !== c.issuer && !FACTIONS[owner].neutral && Game.standing(owner) <= -50;
      const { allMembers } = Game.unitParts(us);
      const tired = allMembers.filter((m) => m.fatigue >= 50);
      summary.replaceChildren(...[
        el('div', {}, '총 전투력 ', el('b', { text: pw }), ` / 권장 ${req}`, el('span', { class: `small ${head < c.size ? 'bad' : 'muted'}`, text: ` · 인원 ${head}/${c.size}` }), UI.h.tipMark(sizeTip(), '권장 인원 설명')),   // D47
        us.length && headsLine(us, 0) ? el('div', { class: 'small muted dispatch-heads', text: headsLine(us, 0) }) : null,
        el('div', { class: 'bar big' }, el('div', { class: 'bar-fill f-power', style: `width:${Math.min(100, (pw / req) * 50)}%` }), el('div', { class: 'bar-mark' })),
        us.length ? el('div', { class: 'small muted', text: tripText(c, us) })
          : el('div', { class: 'muted', text: slots>1 ? (c.endgame ? `대장을 포함해 직속 ${slots}개 부대를 고르세요.` : c.kings ? `직속 용병단을 최대 ${slots}개까지 고르세요.` : `용병단을 최대 ${slots}개까지 고르세요. (직속·외부 합계)`) : '용병단을 하나 고르세요.' }),
        dispatchTrialNote(c, us.length ? Game.contractDays(c, us) : Game.yearDuration(c, c.days)),
        c.final ? null : slotLine(us),
        head < c.size && us.length ? el('div', { class: 'bad small', text: `권장 인원보다 ${c.size - head}명 부족합니다.` }) : null,
        hostile ? el('div', { class: 'bad small', text: `${FACTIONS[owner].name} 평판 −50 이하 영지: 권장 전투력 +20%` }) : null,
        tired.length ? el('div', { class: 'bad small', text: `피로한 단원: ${tired.map((m) => m.name).join(', ')}` }) : null,
        missingHero ? el('div', { class: 'bad small', text: `${HEROES[c.story.hero].name}${josa(HEROES[c.story.hero].name, '이', '가')} 출격 단원에 있어야 합니다.` }) : null,
        c.campaign && !c.operation?.tried.length ? el('div', { class: 'small warn', text: '이 결전을 맡으면 반대 진영의 제안은 사라집니다.' }) : null,
        ...kingsStageLines(c),
        ...(c.final ? [slotLine(us), ownOutLine()] : []),   // UIB2 (Q123 #3): 최종 결전은 「출격!」 바로 위에
      ].filter(Boolean));
      go.disabled = !us.length || missingHero || (Game.expeditionCost(c)>0 && Game.state.gold<Game.expeditionCost(c));
    }

    go.addEventListener('click', () => {
      const us = units();
      UI.closeModal();
      if (Game.dispatch(c.id, us) === true) {
        lastPick.set(pickKeyName,us);
        if(battle && Game.yearTurns){
          if(!s.lastOrders||typeof s.lastOrders!=='object'||Array.isArray(s.lastOrders))s.lastOrders={};
          s.lastOrders[pickKeyName]=us;
          Game.save();
        }
      }
      // 키보드: 다른 의뢰의 「출격 준비」가 남아 있으면 그쪽, 없으면 「다음 날」로
      const a = document.activeElement;
      if (!a || a.textContent !== DISPATCH_BTN) document.getElementById('next-day').focus();
    });
    // Q106: 고를 수 있는 용병단이 하나뿐이면 미리 고른다 (위 이야기 의뢰 자동 선택이 없을 때만 — 직속은 탈진 뺀 기본 단원)
    if (!sel.size) { const only = comps.filter((co) => !lockedOf(co)); if (only.length === 1) sel.set(only[0].id, only[0].own ? defaultMembers(only[0]) : true); }
    refresh(); // 창을 열기 전에 채워 두어야 첫 컨트롤로 초점이 간다
    const intel=el('section',{class:'war-intel'},
      el('h3',{text:'전장 정보'}),
      c.endgame ? finalGuidance(c) : c.raidSize ? raidGuidance(c.enemy, c.raidSize) : null,
      c.raidSize ? el('div',{class:'small raid-roles',text:'중앙 전열이 적을 붙잡으면 양익의 측면 공격이 강해집니다. 중앙이 붕괴하면 몬스터가 후열을 우선 노립니다.'}) : null,
      c.raidSize && !c.endgame ? el('div',{class:'small',text:Game.raidBrief(c.enemy)}) : null,
      c.raidSize && Game.raidPhases[c.enemy] ? Game.raidPhases[c.enemy].map(({skill,hint},i)=>
        el('div',{class:'small raid-phase'},el('b',{text:(i?'폭주 25%':'격노 60%')+' · '+skill.name+'　'}),hint)) : null,
      c.raidSize ? el('div',{class:'small',text:armyLabel(c)+' · 빈자리는 지원군이 채웁니다. 체력 60% 이하에서 격노'+(c.raidSize===50?', 25% 이하에서 폭주':'')+' 상태가 되어 광역기를 더 자주 씁니다.'}) :
      Game.armySize(c) ? el('div',{class:'small',text:'대회전 · '+armyLabel(c)+'  |  빈자리는 세력군이 채웁니다. 전선 지휘관이 쓰러지고 병력이 60% 이하로 줄면 해당 전선이 무너집니다.'}) : null,
      rivalBrief(c), localBrief(c), operationBrief(c), groundPreview(c),
      el('div', { class: 'parties' }, el('span', { class: 'small muted', text: `${PROVINCES[c.province].name} · ${QUEST_TYPES[c.type].name} · ★${c.level} · 의뢰주` }),
        factionTag(c.issuer), c.target ? el('span', { class: 'small muted', text: '대' }) : null, c.target ? factionTag(c.target) : null),
      el('div',{class:'small'},'계약 명성 +'+c.rep,effectPreview(c)),
    );
    const terrain=intel.querySelector('canvas')?.closest('details');
    if(terrain && window.matchMedia('(min-width:761px)').matches) terrain.open=true;
    function jump(label,selector) {
      return el('button',{class:'btn small',text:label,onclick:e=>{
        const target=e.currentTarget.closest('.dispatch').querySelector(selector);
        target.tabIndex=-1;
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'start'});
      }});
    }
    UI.openModal(el('div',{class:'dispatch'},
      el('div',{class:'folio-title'},el('h2',{text:c.title}),
        el('span',{text:'난이도 ★'+c.level})),
      manifest,
      Game.contractPost(c)?el('button',{class:'btn small dispatch-post',
        onclick:()=>openPost(Game.contractPost(c),'move'),
        text:Game.postName(Game.contractPost(c))+' · '+(comps.length?'배치 관리':'대기 부대 없음 · 배치하기')}):null,
      c.sealBounty?el('div',{class:'loss-note',text:'작전 실패 시 후퇴·부분 격파 보수 없음'}):null,
      fine?el('div',{class:'loss-note',text:'패배 시 보수 없음 · 배상금 '+goldNum(fine)+'금 · 원정비 포함 손실 '+goldNum(fine+fee)+'금'}):null,
      fee&&s.gold<fee?el('div',{class:'loss-note',text:'원정비 부족 · 보유 '+goldNum(s.gold)+'금'}):null,
      el('nav',{class:'dispatch-jumps','aria-label':'출격 준비 바로가기'},
        jump('전장 정보','.war-intel'),jump('부대 편성','.muster-desk'),jump('출격 확인','.dispatch-summary')),
      el('div',{class:'orders-layout'},intel,
        el('section',{class:'muster-desk'},
          el('div',{class:'muster-head'},el('h3',{text:'부대 편성'}),pickActions),
          listBox,memberBox)),
      summary,
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '취소', onclick: typeof back==='function'?back:UI.closeModal }), go)));
  }
  UI.openDispatch = openDispatch;

  // ───────── 지도 ─────────
  let mapFilter = null;
  function shakenSeals() {
    return sealRows().filter(r => ['omen', 'warn', 'fallen', 'cracked', 'held', 'resonanceHeld'].includes(r.state)).length;
  }

  function mapOverview(pickRegion) {
    const s = Game.state;
    const filters = [
      ['front', '전선', WorldMap.fronts()],
      ['branch', '지부', new Set([homeProvince(), ...Object.keys(s.branches).filter(k => s.branches[k])])],
      ['rumor', '대장 소문', new Set(Game.capRumorPins())],
      ['boss', '결전·보스', new Set(s.contracts.filter(c => c.boss || c.campaign).map(c => c.province))],
      ['posted', '게시 의뢰', new Set(s.contracts.filter(c => Game.provinceOpen(c.province)).map(c => c.province))],
    ];
    const bar = overviewRow({ class: 'overview-row map-filters', role: 'toolbar', 'aria-label': '판도 거르기' });
    const list = overviewRow({ class: 'overview-row map-places', role: 'list', 'aria-label': '해당 영지' });
    const more = overviewButton('더 보기', () => {
      const expanded = list.classList.toggle('expanded');
      more.textContent = expanded ? '접기' : '더 보기';
      more.setAttribute('aria-expanded', String(expanded));
    }, { hidden: true, 'aria-expanded': 'false' });
    more.classList.add('map-more');
    function apply(key) {
      const active = filters.find(([k, , set]) => k === key && set.size);
      mapFilter = active ? key : null;
      WorldMap.highlight = active ? active[2] : new Set();
      WorldMap.steadyFronts = mapFilter === 'front';
      for (const btn of bar.querySelectorAll('[data-filter]')) btn.setAttribute('aria-pressed', String(btn.dataset.filter === mapFilter));
      list.replaceChildren();
      list.classList.remove('expanded');
      more.hidden = true;
      more.textContent = '더 보기';
      more.setAttribute('aria-expanded', 'false');
      if (!active) return;
      for (const region of Object.values(WORLD.regions)) for (const p of region.provinces) {
        if (!WorldMap.highlight.has(p)) continue;
        const owner = s.provinces[p].owner;
        const btn = overviewButton(PROVINCES[p].name, () => { pickRegion(p); WorldMap.focus(p); },
          { 'aria-label': PROVINCES[p].name + ' · ' + FACTIONS[owner].name });
        btn.prepend(factionFlag(owner, 1, true));
        list.append(el('span', { role: 'listitem' }, btn));
      }
      requestAnimationFrame(() => { more.hidden = list.scrollHeight <= list.clientHeight; });
    }
    for (const [key, label, set] of filters) {
      if (set.size) bar.append(overviewButton(label + ' ' + set.size + (key === 'posted' ? '곳' : ''),
        () => apply(mapFilter === key ? null : key), { 'data-filter': key }));
    }
    const n = shakenSeals();
    if (n) bar.append(overviewButton('봉인: 흔들림 ' + n + ' ▸', () => jumpTab('factions', ['.seal-panel'])));
    apply(mapFilter);
    return [bar, list, more];
  }

  function openPost(p,page='jobs'){
    const s=Game.state;
    if(!Game.guildPosts().includes(p))return UI.closeModal();
    const stationed=s.companies.filter(co=>Game.stationOf(co)===p);
    const jobs=s.contracts.filter(c=>Game.contractPost(c)===p);
    const waiting=stationed.filter(co=>!co.missionId);
    const ready=waiting.flatMap(co=>co.own?Game.availableMembers(co):[]);
    const visit=key=>openPost(p,key);
    const btn=(text,onclick,disabled=false,style='')=>el('button',{type:'button',class:'btn small '+style,text,onclick,disabled});
    const left=el('section',{class:'post-garrison'},el('h3',{text:'주둔 용병단 · '+stationed.length+'개'}));
    for(const co of stationed){
      const out=s.missions.find(mi=>mi.id===co.missionId);
      const available=co.own?Game.availableMembers(co):[];
      left.append(el('div',{class:'post-company'},
        el('div',{class:'row-inline'},companyFlag(co),el('b',{text:co.name})),
        el('div',{class:'small muted',text:out?'출격 중 · '+Game.tripTime(Game.turnsLeft(out))+' 후 귀환':
          co.own?'대기 '+available.length+' / '+Game.members(co).length+'명':'외부 계약 · '+co.size+'명'}),
        !out&&co.own?Game.members(co).map(m=>el('button',{class:'post-member',onclick:()=>UI.openMerc(m.id)},
          chipFace(m.look),el('span',{},el('b',{text:m.name+' Lv.'+m.level}),
            el('span',{class:'small muted',text:Game.className(m)})),
          el('span',{class:'small '+(m.status!=='idle'||m.fatigue>=80?'bad':'good'),
            text:m.status==='idle'?'피로 '+Math.ceil(m.fatigue):m.status==='injured'?'부상':'출격 중'}))):null));
    }
    if(!stationed.length)left.append(el('p',{class:'muted',text:'주둔 부대가 없습니다. 배치에서 용병단을 불러오세요.'}));
    left.append(btn('용병단 편성',()=>{UI.closeModal();UI.setTab('companies')}));
    const right=el('section',{class:'post-work'});
    const nav=el('div',{class:'post-nav'},...[
      ['jobs','의뢰 '+jobs.length],['move','배치'],['build','시설 증축'],['office','지부 운영']
    ].map(([k,label])=>btn(label,()=>visit(k),false,k===page?'primary':'')));
    right.append(nav);
    const regional=Game.regionalRate(p);
    if(regional)right.append(el('div',{class:regional>0?'small good':'small bad',text:regional>0?'해방 지역 · '+Game.state.regionalRecovery[p]+'년까지 신규 일반 의뢰 보수 +20%':'재해 지역 · 신규 일반 의뢰 보수 '+regional+'%'+(p===homeProvince()?'':' · 지부 경비 연 +'+Game.regionalOverhead(p)+'금')}));
    right.append(el('div',{class:'small muted',text:'지부당 연 15금 + 다른 지부마다 18금 · 전체 연 '+goldNum(Game.branchExpense())+'금 · 현지 수주 누적 '+Game.localLoad(p)+'/8 · 매년 2 회복 · 새 일반 의뢰 최대 45% 감액'}));
    if(page==='jobs'){
      const quota=Number(p!==homeProvince())+Game.postLevel(p,'desk');
      right.append(el('p',{class:'small muted',text:(quota?'현지 의뢰 연 '+quota+'건 · ':'')+'담당 일반 의뢰는 이곳에서 출격합니다. 공략전·대토벌 등 합동 의뢰는 전체 게시판에서 편성하세요.'}));
      if(!jobs.length)right.append(el('p',{text:'남은 의뢰가 없습니다. 의뢰소를 증축하면 현지 의뢰가 추가됩니다.'}));
      for(const c of jobs){
        const can=goCompanies(c).length>0,fee=Game.expeditionCost(c);
        right.append(el('div',{class:'post-job'},
          el('div',{class:'grow'},el('strong',{text:c.title}),
            el('div',{class:'small muted',text:PROVINCES[c.province].name+' · ★'+c.level+' · 권장 '+c.size+'명 · '+(Game.instantContract(c)?'즉시 귀환':Game.tripTime(Game.yearDuration(c,c.days)))}),
            el('span',{class:'small warn',text:'보수 '+goldNum(c.reward)+'금'+(fee?' · 원정비 '+fee+'금':'')+(c.localRate?' · 수요 −'+c.localRate+'%':'')+(c.post?' · 올해 마감':'')})),
          btn(!can?'대기 부대 필요':fee&&fee>s.gold?'원정비 부족':'출격 준비',()=>openDispatch(c,()=>visit('jobs')),!can||!!fee&&fee>s.gold,'primary')));
      }
      right.append(btn('전체 의뢰 게시판',()=>{UI.closeModal();UI.setTab('contracts')}));
    }else if(page==='office'){
      right.append(GuildChapters.officePanel(p,()=>visit('office')));
    }else if(page==='move'){
      right.append(el('p',{class:'small muted',text:'부대별 계절당 1회 무료 이동 · 출격 중에는 이동 불가 · 거점을 옮기면 이전 거점의 일반 의뢰에 출격할 수 없습니다.'}));
      for(const co of s.companies){
        const here=Game.stationOf(co);
        const dest=here===p?Game.guildPosts().filter(q=>q!==p):[p];
        const select=el('select',{class:'input','aria-label':co.name+' 배치할 거점'},dest.map(q=>el('option',{value:q,text:Game.postName(q)})));
        const why=dest.length?Game.stationBlock(co,dest[0]):'다른 지부 없음';
        right.append(el('div',{class:'post-job'},el('div',{class:'grow'},el('b',{text:co.name}),
          el('div',{class:'small muted',text:'현재 '+Game.postName(here)}),
          dest.length>1?select:null),
          btn(why||(here===p?(dest.length>1?'이동':Game.postName(dest[0])+' 이동'):'여기에 배치'),()=>{
            if(Game.stationCompany(co.id,select.value))visit('move');
          },!!why,'guard')));
      }
    }else{
      right.append(el('p',{class:'small muted',text:'이 거점에만 적용 · 최대 3단계 · 아래 효과는 단계당 수치입니다. 길드 공통 시설과 함께 적용됩니다.'}));
      for(const [key,[name,,desc]] of Object.entries(Game.postFacilities)){
        const level=Game.postLevel(p,key),price=Game.postPrice(p,key);
        right.append(el('div',{class:'post-job'},el('div',{class:'grow'},
          el('b',{text:name+' '+level+' / 3'}),el('div',{class:'small muted',text:desc})),
          btn(level===3?'완료':goldNum(price)+'금 증축',()=>{if(Game.upgradePost(p,key))visit('build')},level===3||s.gold<price,'guard')));
      }
      right.append(btn('길드 공통 시설',()=>{UI.closeModal();UI.setTab('facilities')}));
    }
    UI.openModal(el('div',{class:'post-office'},
      el('div',{class:'folio-title'},el('h2',{},uiIcon('branch',22),Game.postName(p)),el('span',{},icon('coin'),' '+goldNum(s.gold)+'금')),
      el('div',{class:'post-strip'},'대기 '+waiting.length+'부대 · 직속 대기 '+ready.length+'명 · 출격 중 '+(stationed.length-waiting.length)+'부대'),
      Game.yearTurns?GuildChapters.localCase(p):null,
      el('div',{class:'post-columns'},left,right),
      el('div',{class:'modal-actions'},btn('닫기',UI.closeModal))));
  }

  UI.nav.openPost = openPost;
  T.map = (root) => {
    const s = Game.state;
    root.append(el('div', { class: 'panel-head' },
      el('h2', { text: '대륙 에르덴' }),
      el('span', { class: 'muted small ic-line' }, '색은 영지를 다스리는 세력입니다. ', uiIcon('war', 13, '', '⚔'), ' 전쟁 중인 전선, ', uiIcon('star', 13, '', '★'), ' 수도 · 거점을 누르면 지부 관리 · 다른 영지는 확대 (바다/우클릭: 전체 지도).')));
    if(Game.yearTurns&&s.ledger)root.append(sealLedger());
    const info = el('div', { class: 'region-info' });
    // 지역 영향력 (세력마다 그 지역에 가진 지방의 장악도 합 ÷ 지역 지방 수, 저장하지 않고 그때 센다)과 명소·고개
    const regionLines = (p) => {
      const pr = PROVINCES[p], R = WORLD.regions[pr.region];
      if (!R) return [];
      const sum = {};
      R.provinces.forEach((q) => { const st = s.provinces[q]; sum[st.owner] = (sum[st.owner] || 0) + st.control; });
      const inf = Object.entries(sum).map(([f, v]) => [f, v / R.provinces.length]).sort((a, b) => b[1] - a[1]);
      const pass = (WORLD.passes || []).find((pz) => pz.province === p);
      return [
        el('div', { class: 'small muted', text: `${R.name} · 영지 ${R.provinces.length}곳` }),
        el('div', { class: 'cohesion' }, el('span', { class: 'small muted', title: '길드의 세력 평판과 별개입니다.\n영지 장악도와 보유 영지 수를 함께 반영합니다.', text: '지역 영향력' }),
          el('div', { class: 'bar thin' }, inf.map(([f, v]) => el('div', { class: 'bar-fill', title: `${FACTIONS[f].name} ${Math.round(v)}`, style: `width:${v}%;background:${FACTIONS[f].color}` }))),
          el('span', { class: 'small', text: inf.length ? Math.round(inf[0][1]) : 0 })),
        el('div', { class: 'chips' }, inf.map(([f, v]) => el('span', { class: 'chip', title: `${FACTIONS[f].name}의 지역 영향력` }, factionFlag(f, 1), ` ${FACTIONS[f].short} ${Math.round(v)}`))),
        // 명소 (M7): 이름과 지금 주인이 받는 효과, 길드 혜택 (◆ = 지금 받음), 원군, 재앙이 쥐면 (js/faction.js lmLines)
        ...(pr.landmarks || []).map((lk) => {
          const l = WORLD.landmarks[lk];
          return el('div', { class: 'small landmark' }, el('b', { class: 'ic-line' }, uiIcon('landmark', 14, '', '🏛'), ` ${l.name}`), Game.landmarkSeen(p) ? null : el('span', { class: 'muted', text: ' · 아직 가 보지 않음' }),
            ...Game.lmLines(l).map(([k, v]) => el('div', { class: k.startsWith('길드 ✓') ? 'good' : 'muted', text: `${k.replace(' ✓', ' ◆')}: ${v}` })));
        }),
        pass ? el('div', { class: 'small muted', text: `▲ ${pass.name}: ${pass.desc}` }) : null,
      ];
    };
    const fill = (p) => {
      const pr = PROVINCES[p], st = s.provinces[p];
      const owner = st.owner;
      const open = Game.provinceOpen(p);
      const contracts = s.contracts.filter((c) => c.province === p);
      const wars = Game.warsOf(owner).filter((f) => Game.reachable(f, owner).includes(p));
      const boss = BOSSES[p];
      info.replaceChildren(...[
        Game.yearTurns?GuildChapters.region(p):null,
        Game.yearTurns&&Game.guildPosts().includes(p)?el('button',{class:'btn primary enter-post',text:Game.postName(p)+' 열기',onclick:()=>openPost(p)}):null,
        Game.yearTurns&&p!==homeProvince()&&!s.branches[p]&&!Game.canBranch(p)?el('div',{class:'small muted',text:Game.canBranchText(Game.canBranchWhy(p))}):null,
        el('h3', { class: 'region-name', text: pr.name }),
        Game.yearTurns ? el('div',{class:Game.localDanger(p)>=4?'small warn':'small muted',
          text:'몬스터 위험도 '+Game.localDanger(p)+'/5'+(Game.localDanger(p)>=4?' · 황폐화':'')}) : null,
        // 지방 설명과 장소 (world_v2.json provinces[].desc·places, M8). 설명은 Game.provinceDesc — 해금 전 숨은 진실을 잇는 문장은 뺀다
        Game.provinceDesc(p) ? el('p', { class: 'small province-desc', text: Game.provinceDesc(p) }) : null,
        (pr.places || []).length ? el('div', { class: 'small muted', text: `장소: ${pr.places.join(' · ')}` }) : null,
        el('div', { class: 'parties' }, factionTag(owner), el('span', { class: 'small muted', text: `${TERRAIN[pr.terrain].name}${Game.isCapital(p) ? ' · 수도' : ''}${p === homeProvince() ? ' · 길드 본거지' : ''}` })),
        el('div', { class: 'cohesion' }, el('span', { class: 'small muted', text: '장악도' }),
          el('div', { class: 'bar thin' }, el('div', { class: 'bar-fill f-cohesion', style: `width:${st.control}%` })), el('span', { class: 'small', text: st.control })),
        Game.yearTurns&&Game.crownHouse(p)?el('div',{class:'small',text:Game.crownHouse(p)+(s.feud&&[s.feud.a,s.feud.b].includes(Game.crownHouse(p))?' · 영지전 중 · '+Game.feudText():'')}):null,
        ...regionLines(p),
        wars.length ? el('div', { class: 'small bad ic-line' }, uiIcon('war', 14, '', '⚔'), ' 전선: ', wars.map((f) => FACTIONS[f].name).join(', ')) : null,
        el('div', { class: 'small muted', text: open ? `활동 가능 · ${(() => {   // L9 M1: 고정 TIER_LEVELS 대신 지금 게시된 의뢰의 ★ 범위 (없으면 의뢰의 ★ 를 보라는 말)
          const lv = contracts.map((c) => c.level);
          if (!lv.length) return '지금 게시된 의뢰 없음';
          const lo = Math.min(...lv), hi = Math.max(...lv);
          return `게시 의뢰 ★${lo === hi ? lo : `${lo}~${hi}`}`;
        })()}` : `잠김 — 길드 ${RANKS[pr.tier].name} 등급 필요` }),
        el('div', { class: 'small muted', text: '이 지형의 일반 괴물' }),   // L9 M7: 지금 의뢰의 적이 아니라 지형의 일반 구성표
        el('div', { class: 'enemy-list' }, TERRAIN[pr.terrain].enemies.map((e) => el('div', { class: 'enemy' },
          enemyEmblem(e, 28) || Sprites.clone(Sprites.monster(e, 2, 0), 'mini'), el('span', { class: 'small', text: e })))),
        // (P2) 스카우팅 판: 이 지역이 숙련병 스카우트 거점인지·지부를 열면 거점이 되는지 한 줄 + 접수대 길잡이 (§7.3)
        Game.scoutProvinceLine && Game.scoutProvinceLine(p) && (s.branches[p] || Game.canBranch(p)) ? el('div', { class: 'small scout-prov ic-line' }, uiIcon('scroll', 14, '', '🔍'), ` ${Game.scoutProvinceLine(p)} `,
          s.branches[p] ? el('button', { type: 'button', class: 'linkish', onclick: () => jumpTab('recruit', ['.scout-sites']) }, '접수대 ▸') : null) : null,
        // CR: 대장 소문 — 이 영지에 머무는 소문 대장 (지부를 열면 다음 날 찾아옴), 막힌 이웃 영지 대신 이 영지 지부로 연락이 닿는 대장
        ...Game.capRumorMapLines(p).map((t) => el('div', { class: 'small warn cap-rumor-line', text: `📍 ${t}` })),
        // CR (Q95): 막힌 소문 영지 — 지금 지부를 열 수 있는 영지로 (같은 지역 먼저, 지역 전체가 막혔으면 이웃 지역 — Game.capBranchAlt)
        ...Game.capRumorAltsAt(p).map((q) => el('button', { class: 'btn small cap-alt', type: 'button', onclick: () => UI.nav.province(q) }, `${PROVINCES[q].name} 보기 ▶`)),
        // L22: 소문 판은 대장 영입 의뢰·「속삭임 끊기」에 지부 ×1.1 이 없다 (js/contract.js noBranchPay — js/captains.js·js/faction.js)
        s.branches[p] ? el('div', { class: 'good small ic-line' }, uiIcon('branch', 14, '', '⚑'), ` 길드 지부 운영 중: 이 영지 의뢰가 더 자주 등장 · 새 의뢰 기본 소요 −1일(최소 1일) · 금화 보수 +10%${Game.capRumorOn() ? '(대장 영입·속삭임 끊기 제외)' : ''}`) : null,
        // Q104: 지부를 연 직후 연락이 닿은 소문 대장 (Game.buildBranch 와 같은 셈 — 연 뒤에 capContact 가 참이 된 대장, 때는 capComeWhen). 이 화면에서 연 지부만, 다음 날 지운다
        s.branches[p] && branchMet && branchMet.p === p && branchMet.day === s.day && branchMet.text ? el('div', { class: 'good small branch-met', role: 'status', text: branchMet.text }) : null,
        s.branches[p] ? null
          : Game.canBranch(p) ? el('button', { class: 'btn small guard establish-post', disabled: s.gold < Game.branchCost(p) ? 'disabled' : null, onclick: () => {openBranch(p);if(Game.yearTurns&&s.branches[p])openPost(p)} },
            uiIcon('branch', 14, '', '⚑'), ' 길드 지부 개설 ', icon('coin'), ` ${goldNum(Game.branchCost(p))}${Game.yearTurns?' · 연간 운영비 +'+(Game.branchExpense(Game.guildPosts().length)-Game.branchExpense()+Game.regionalOverhead(p))+'금':''}`) : null,
        boss && open ? el('div', { class: `row boss-row ${s.bossDefeated[p] ? 'done' : ''}` },
          enemyEmblem(boss.enemy, 32) || Sprites.clone(Sprites.monster(boss.enemy, 2, 0), 'mini'),
          el('div', { class: 'grow' }, el('div', { class: 'small bad', text: `지역 보스: ${boss.name}` }),
            el('div', { class: 'small muted', text: s.bossDefeated[p] ? '토벌 완료 · 이 영지 의뢰 보상 +10%' : (() => {
              const g = Game.bossProgress(p), where = BOSS_RULES.on && BOSS_RULES.region ? `${((WORLD.regions || {})[pr.region] || {}).name || '이 지역'} 의뢰` : '이 영지 의뢰';
              return `${where} ${Math.min(g.have, g.need)}/${g.need}회 성공 시 출현`;
            })() }))) : null,
        open ? el('h3', { text: `이 영지의 의뢰 (${contracts.length})` }) : null,
        open ? el('div', { class: 'list' }, contracts.length ? contracts.map((c) => el('div', { class: 'row' },
          factionFlag(c.issuer, 2, true),
          el('div', { class: 'grow' }, el('div', { text: c.title }), el('div', { class: 'small muted', text: `${QUEST_TYPES[c.type].name} · ★${c.level} · 보상 ${c.reward}` })),
          el('button', { class: 'btn small', text: DISPATCH_BTN, onclick: () => openDispatch(c) }))) : el('div', { class: 'muted small', text: Game.canBranch(p) ? '이 영지에 지금 의뢰가 없습니다. 지부를 열면 이 영지 의뢰가 더 자주 올라옵니다.' : '의뢰가 없습니다.' })) : null,
      ].filter(Boolean));
    };
    // 지역마다 <optgroup>, 고르면 그 지역을 확대한다
    const option = (p) => el('option', { value: p, text: PROVINCES[p].name });
    const select = el('select', { id: 'map-region', class: 'input', onchange: (e) => { WorldMap.focus(e.target.value); visitRegion(e.target.value); } },
      Object.values(WORLD.regions).map((R) => el('optgroup', { label: R.name }, R.provinces.map(option))));
    function pickRegion(p) {
      WorldMap.selected = p;
      select.value = p;
      fill(p);
    }
    function visitRegion(p){
      pickRegion(p);
      if(Game.yearTurns && Game.guildPosts().includes(p))openPost(p);
      else {
        info.scrollTop=0;
        if(window.innerWidth<960)info.scrollIntoView({block:'start'});
      }
    }
    const cvs = WorldMap.create(visitRegion);
    pickRegion(WorldMap.selected);
    root.append(el('div', { class: 'map-layout' }, el('div', {class:'cartography'},
      el('div', { class: 'map-region-control' }, el('label', { for: 'map-region', text: '영지 찾기' }), select,
        el('button', { class: 'btn small', text: '전체 지도', onclick: () => WorldMap.zoomOut() })),
      ...mapOverview(visitRegion),
      el('div', { class: 'map-wrap' }, cvs),
      Game.yearTurns?el('div',{class:'post-links'},Game.guildPosts().map(p=>{
        const n=s.companies.filter(co=>Game.stationOf(co)===p&&!co.missionId).length;
        const count=s.contracts.filter(c=>Game.contractPost(c)===p).length;
        return el('button',{class:'post-link','data-post':p,onclick:()=>{pickRegion(p);openPost(p)}},
          uiIcon('branch',18),el('b',{text:Game.postName(p)}),el('span',{text:'대기 '+n+'부대 · 의뢰 '+count}));
      })):null),
      el('aside',{class:'map-side'},info)));

  };

  // ───────── 세력 ─────────
  const perkLine = (on, text) => el('div', { class: `small ${on ? 'good' : 'muted'}`, text: `${on ? '◆' : '○'} ${text}` });
  const perkNote = (text) => el('div', { class: 'small muted perk-note', text });
  // L9 E1: 세력 대여 줄 — 지급 문턱·회수 문턱 (LOAN_RECALL_MARGIN, js/faction.js checkFactionRewards)과 지금 그 장비를 가졌는지 (findLoan, 규칙은 그대로)
  const loanLine = (f, i) => {
    const def = (FACTION_LOANS[f] || [])[i];
    if (!def) return null;
    const held = !!Game.findLoan(f, i);
    return perkLine(held, `평판 ${def.at}에 ${i >= 2 ? '추가 ' : ''}대여: ${def.name} · ${def.at - LOAN_RECALL_MARGIN} 미만이면 회수${held ? ' · 보유 중' : ''}`);
  };
  function standingWeightLine(f) {
    const w = Game.standingWeights(f);
    const parts = [];
    if (w.gain < 1) parts.push(el('span', { class: 'chip bad', text: `상승 ×${w.gain}` }));
    parts.push(el('span', { class: `chip ${w.loss > 1 ? 'bad' : 'good'}`, title: '높은 평판일수록 쉽게 깎이고, 길드 명성이 하락을 덜어 줍니다', text: `하락 ×${w.loss.toFixed(2)}` }));
    return el('div', { class: 'chips' }, el('span', { class: 'small muted', text: '평판 변화' }), parts);
  }

  function doctrineBox(f) {
    const d = DOCTRINES[f];
    const level = (v, lo, hi, labels) => (v >= hi ? labels[2] : v >= lo ? labels[1] : labels[0]);
    const aggr = level(d.aggression, 0.7, 1.2, ['소극적', '보통', '호전적']);
    const peace = level(d.peaceAt, 40, 60, ['빠름', '보통', '완강']);
    const foes = Object.keys(d.targets).sort((a, b) => d.targets[b] - d.targets[a]);
    const likes = Object.entries(d.bias).filter(([, v]) => v >= 1.5).sort((a, b) => b[1] - a[1]).map(([k]) => QUEST_TYPES[k].name);
    return el('div', { class: 'doctrine' },
      el('div', { class: 'doctrine-head' }, el('span', { class: 'doctrine-name', text: `강령: ${d.name}` }), el('span', { class: 'doctrine-motto', text: `「${d.motto}」` })),
      el('div', { class: 'small', text: d.desc }),
      el('div', { class: 'chips' },
        el('span', { class: `chip ${aggr === '호전적' ? 'bad' : aggr === '소극적' ? 'good' : ''}`, text: `호전성 ${aggr}` }),
        el('span', { class: 'chip', text: `강화 ${peace}` }),
        d.reach > 1 ? el('span', { class: 'chip warn', text: `원정 거리: 영지 ${d.reach}곳` }) : null,
        d.defense < 1 ? el('span', { class: 'chip good', text: `수비 ×${d.defense}` }) : null,
        d.pay > 1 ? el('span', { class: 'chip good', text: `보수 ×${d.pay}` }) : null,
        foes.length ? el('span', { class: 'chip bad' }, '주적 ', foes.map((g) => factionFlag(g, 1, true))) : el('span', { class: 'chip', text: '주적 없음' }),
        likes.length ? el('span', { class: 'chip', text: `주로 ${likes.join('·')} 의뢰` }) : null));
  }

  // 세계 2 봉인 상태: 수호 세력마다 봉인과 그 상태, 진행 중인 반란·재해 (규칙: 수호 세력이 몰리면 그 봉인이 깨진다)
  // 용의 맹약의 두 수호 세력은 따로 적는다 — 부족 연합 줄은 「산의 문」으로만 (두 자물쇠가 한 봉인이라는 것은 숨은 진실, docs/world_v2/SPOILERS.md 4)
  // resonanceHeld: 공명으로 그쳤지만 반란의 봉인 예외(rules.rebellion.sealBreak)로 아직 깨질 수 있는 봉인 — 「깨짐」으로 적지 않는다
  // slain·driven: 재해가 끝나 다시 닫힌 작은 봉인, calmed: 깨어난 재앙이 토벌된 큰 봉인
  const SEAL_STATE = { omen: ['징조', 'warn'], warn: ['흔들림', 'bad'], rise: ['깨짐', 'bad'], resonance: ['깨짐 · 공명', 'bad'], scourge: ['깨짐 · 재해', 'bad'],
    resonanceHeld: ['공명 · 아직 버팀', 'bad'], slain: ['재해 토벌 · 다시 닫힘', 'good'], driven: ['재해 물러감 · 다시 닫힘', 'good'], calmed: ['깨짐 · 재앙 토벌', 'warn'],
    cracked: ['금이 감', 'warn'], intact: ['온전', 'good'], fallen: ['몰림', 'bad'], held: ['몰림 · 아직 버팀', 'warn'] };
  // 큰 봉인 준비 (새 규칙 판 — Game.sealStatus(), 상태를 바꾸지 않는다. sealReady() 는 준비된 첫날을 적으므로 화면에서 부르지 않는다). 옛 판은 null
  function sealHeldList() {
    const st = Game.sealStatus ? Game.sealStatus() : null, w = st && st.wait;
    return w ? [w, ...(w.more || [])] : [];
  }
  function sealHeldName(x) {
    const z = Game.sealByKey(x.key);
    return !z ? x.key : z.gate && z.keepers.indexOf(x.by) > 0 ? z.gate.name : z.name;   // 부족 연합 쪽은 「산의 문」으로만 (SPOILERS.md 4, sealHold 와 같게)
  }
  function sealLedger(){
    const b=Game.sealsBook(),s=Game.state;
    const title=Game.greatKeepers().map(h=>{
      const x=b.houses[h];return FACTIONS[h].short+' '+x.value+'/'+x.cap+' '+Game.sealPhases[Game.sealPhase(x.value)];
    }).join(' · ');
    const box=ledgerFold('seal-cycle','대봉인 · '+title+' · 지역 재해 '+Game.regionalHosts().length);
    const note=text=>el('div',{class:'small',text});
    box.append(note('전쟁과 영토 상실로 피해가 쌓이면 반란 규모가 커집니다. 봉기가 안정도와 복구 상한을 깎고, 균열이 불안을 키웁니다. 불안 40부터 안정도가 더 감소합니다.'));
    for(const h of Game.greatKeepers()){
      const x=b.houses[h],rb=s.rebellions?.[h],r=rb?.scale||Game.revoltScale(h);
      box.append(el('div',{class:'career-book'},el('b',{text:FACTIONS[h].name+' · '+Game.sealsOf(h)[0].name+' · 안정 '+x.value+'/'+x.cap}),
        note('전쟁 피해 '+x.war+' · 누적 참전 '+x.interventions+'회 · 사회 불안 '+x.unrest+'/100 · '+(x.stock?'비축 완료':'비축 없음')+(x.patrolUntil>=s.day?' · 수호대 '+x.patrolUntil+'년까지':x.patrolReady>s.day?' · 수호대 '+x.patrolReady+'년 재파견':' · 안정 80 이하 또는 불안 25 이상이면 수호대 파견 가능')),
        note((rb?rb.end?'반란 종결':'봉기 중':'예상 반란')+' '+r.tier+'단계 · 최대 '+r.lands+'곳 · 안정 -'+r.hit+' · 상한 -'+r.scar),
        note(h==='crown'?'침식 시 마물 번식 · 붕괴 징후부터 비룡 출몰':'침식 시 지역 황폐화 · 붕괴 징후부터 망령 출몰')));
    }
    box.append(note('반복 참전은 평시에도 불안을 키우고 복구 상한을 낮춥니다. 전쟁 피해 45 이상과 불안 55 이상이면 수도 인접 영지에서 봉기할 수 있습니다. 기존 패권 팽창도 봉기를 일으킵니다. 중재·구호·복구는 특별 의뢰에서 진행합니다.'));
    if(Game.hostPactActive())box.append(note('한시 동맹 · '+(s.secondHost.until-s.day)+'년간 두 번째 재앙군의 추가 공세가 첫 재앙군만 노립니다.'));
    if(s.secondHost)box.append(note('동시 침공 · '+FACTIONS[s.secondHost.key].name+' · '+s.secondHost.step+'/5 · 재앙군끼리도 교전합니다. 첫 수장 토벌 후 다음 최종 결전이 열립니다.'));
    const keepers=FACTION_KEYS.filter(f=>Game.sealsOf(f).some(z=>z.grade==='lesser')&&!s.cornered?.[f]?.done);
    if(keepers.length)box.append(note('일반 봉인 부담 · 18년부터 전쟁과 영지 상실로 누적 · 100에서 파괴'));
    if(keepers.length)box.append(note(keepers.map(f=>FACTIONS[f].short+' '+(s.cornered?.[f]?.strain||0)).join(' · ')));
    for(const sc of Game.regionalHosts()){
      const t=Game.regionalStage(sc);
      box.append(note('재해권 보수 −'+(10*(t+1))+'% · 인접 지부 경비 연 +'+(60*(t+1))+'금'+(t>=2?' · 재앙군 합류 대상 · 상한 피해 누적 '+(sc.scars||0):'')));
      box.append(note(FACTIONS[sc.key].name+' · '+Game.provincesOf(sc.key).length+'/6곳 · 해방 '+(sc.step||0)+'/3 · '+Game.regionalStatus(sc)));
      const raided=Object.keys(sc.raids||{}).filter(p=>sc.raids[p]>=s.day-1);
      if(Game.regionalStage(sc)&&raided.length)box.append(note('습격 지역 · '+raided.map(p=>{
        const m=Game.warMarket(p);
        return PROVINCES[p].name+' ('+(m.detour?'우회':m.route?'교역 절반':'봉쇄')+' · 물가 +'+m.inflation+'%)';
      }).join(', ')));
    }
    box.append(el('button',{class:'btn small',text:'특별 의뢰 보기',onclick:()=>{foldState.add('world-book');foldState.add('world-seals');UI.setTab('contracts');}}));
    for(const line of b.history.slice(0,8))box.append(note(line));
    return box;
  }
  function sealGateBox() {
    if(Game.yearTurns)return sealLedger();
    const s = Game.state, st = Game.sealStatus ? Game.sealStatus() : null;
    if (!st) return null;
    const SG = Game.rkT().sealGate, held = sealHeldList();
    const ready = st.ready || (st.now ? { day: s.day, by: st.now } : null);
    const heldChip = held.length ? el('span', { class: 'chip warn', title: '수호 세력이 몰렸지만, 큰 재앙에 맞설 채비가 끝날 때까지 큰 봉인이 버팁니다. 길드가 채비를 갖추거나 큰 재앙이 한 번 깨어난 적이 있으면 채비가 끝나고, 버티던 봉인들을 차례로 판정합니다. 이미 재앙이 깨어 있으면 봉인마다 결과가 다를 수 있습니다.' },   // D51 C4: js/faction.js sealReady·sealWaitDaily·breakSeal
      `버티는 큰 봉인: ${held.map((x) => `${sealHeldName(x)} (${s.day - x.day + 1}일째)`).join(' · ')}`) : null;
    if (ready) {
      const text = ready.by === 'calamity' ? '큰 재앙이 이미 깨어난 적이 있어, 큰 봉인은 더 이상 길드의 채비를 기다리지 않습니다.'
        : ready.by === 'backstop' ? `${ready.day}일차가 지나 큰 봉인이 더는 버티지 못합니다. 수호 세력이 몰리면 큰 봉인이 깨집니다.`
        : `길드가 큰 재앙에 맞설 채비를 갖췄습니다 (${ready.day}일차). 이제 수호 세력이 몰리면 큰 봉인이 깨집니다.`;
      return el('div', { class: 'seal-gate small' }, el('div', { class: 'chips' }, el('span', { class: `chip ${ready.by === 'guild' ? 'good' : 'warn'}`, text: '큰 봉인: 채비 끝' }), heldChip),
        el('div', { text }));
    }
    const ri = RANKS.findIndex((r) => r.name === SG.rank), rankOk = Game.rankIndex() >= ri;
    const clauses = Game.sealGateClauses(SG) || [];
    const cls = clauses.map((cl) => ({ need: cl[0], have: Game.examCount(cl), text: Game.examText([cl]) }));
    const done = (rankOk ? 1 : 0) + cls.filter((c) => c.have >= c.need).length, all = 1 + cls.length;
    // 조건 하나에 한 줄, 표시 ◆(갖춤) / □(아직). 조건 안의 「·」(최상급·평균 Lv52)와 갈리게 (12-05 검토). 머리 칩의 수는 조건 수, 줄 끝의 수는 용병단 수
    const line = (ok, text, extra) => el('li', { class: ok ? 'good' : '' }, el('b', { class: 'seal-mark', text: ok ? '◆' : '□' }), ` ${text}`,
      extra ? el('span', { class: 'muted', text: ` ${extra}` }) : null);
    return el('div', { class: 'seal-gate small' },
      el('div', { class: 'chips' },
        el('span', { class: 'chip warn', title: `큰 봉인 채비: 길드 등급 ${SG.rank} 이상, ${Game.examText(clauses)}` }, `큰 봉인 채비: 조건 ${done}/${all}`), heldChip),
      el('div', { text: '길드가 큰 재앙에 맞설 채비를 갖추기 전에는 수호 세력이 몰려도 큰 봉인이 버팁니다.' }),
      el('ul', { class: 'seal-checklist' },
        line(rankOk, `길드 등급 ${SG.rank} 이상`, rankOk ? null : `— 지금 ${RANKS[Game.rankIndex()].name}`),   // D49: 모자라면 지금 등급
        clauses.map((cl, i) => {
          const c = cls[i], li = line(c.have >= c.need, c.text, `— 갖춘 용병단 ${c.have}개`), gaps = c.have >= c.need ? [] : examGaps(cl, c.need - c.have);
          if (gaps.length) li.append(el('ul', { class: 'seal-gaps muted' }, gaps.map((t) => el('li', { text: t }))));
          return li;
        })));
  }
  // D49·D50: 아직 못 채운 조항 아래 — 채우는 데 가장 가까운 직속 용병단부터 모자란 것만 (Game.examFit: examCount 와 같은 셈). 몇 개 더 필요한지(want)만큼, 많아도 셋.
  // 가까운 순 = 모자란 조건 가짓수 → 모자란 레벨 합(평균·대장) → 단계 모자란 대원 수 → 모자란 인원. 언제 채워질지는 적지 않는다.
  // 평균은 소수 첫째 자리에서 버림 (49.96 이 「50/50」 으로 보이지 않게). 직속 용병단이 모자라면 그 수도
  const SEAL_GAP_MAX = 3;
  //  UIB2: 승급 심사 상자(examBox)도 같은 셈을 쓴다 (예전 이름 sealGaps)
  function examGaps(cl, want) {
    const [, tier, avg, cap] = cl;
    const rows = Game.ownCompanies().map((co) => Game.examFit(co, cl)).filter((f) => !f.ok).map((f) => {
      const miss = [];
      if (f.heads < 4) miss.push(`인원 ${f.heads}/4명`);
      if (f.low) miss.push(`${tier === 2 ? '최상급' : '상급'} 아닌 대원 ${f.low}명`);
      if (f.avg < avg) miss.push(`평균 Lv${Math.floor(f.avg * 10 + 1e-9) / 10}/${avg}`);
      if (cap && f.lead < cap) miss.push(f.lead ? `대장 Lv${f.lead}/${cap}` : '대장 없음');
      return { f, miss, lv: Math.max(0, avg - f.avg) + Math.max(0, cap - f.lead) };
    }).sort((a, b) => a.miss.length - b.miss.length || a.lv - b.lv || a.f.low - b.f.low || b.f.heads - a.f.heads);
    const out = rows.slice(0, Math.min(want, SEAL_GAP_MAX)).map((r) => `${r.f.c.name}: ${r.miss.join(' · ')}`);
    const lack = want - rows.length;   // 조항에 못 든 직속 용병단을 다 채워도 모자란 수
    if (lack > 0) out.push(`직속 용병단 ${lack}개 더 필요`);
    return out;
  }
  // UIB2 (Q123 #2): 다음 등급이 승급 심사 등급일 때 용병단 탭 위에 심사 조건 · 모자란 것 (Game.examStatus · examFit — 일지 심사와 같은 셈, 읽기만).
  // 명성이 먼저 닿든 아니든 보인다 (심사가 다음 등급의 일). 옛 표(심사 없음)·심사가 다음 등급이 아닌 판은 없음. 명성은 위 막대와 같은 보이는 명성 (미확인 보고서 몫 뺌)
  function examBox() {
    if (!Game.rankPace() || !Game.rkT().exam) return null;
    const ex = Game.examStatus();
    const repRi = UI.h.shownRankIndex(), gi = Game.gateIndex();
    if (!ex || Math.min(repRi, gi) < gi) return null;   // 지금 등급이 심사 바로 아래 등급일 때만 (다음 등급 = 심사 등급)
    const E = Game.rkT().exam[ex.rank], waiting = repRi > gi;
    const met = ex.clauses.filter((c) => c.have >= c.need).length, all = ex.clauses.length;
    const line = (ok, text, extra) => el('li', { class: ok ? 'good' : '' }, el('b', { class: 'seal-mark', text: ok ? '◆' : '□' }), ` ${text}`,
      extra ? el('span', { class: 'muted', text: ` ${extra}` }) : null);
    return el('div', { class: 'seal-gate exam-box small' },
      el('div', { class: 'chips' }, el('span', { class: `chip ${met === all ? 'good' : 'warn'}`, title: `${ex.rank} 승급 심사: ${ex.text}` }, `${ex.rank} 승급 심사: 조건 ${met}/${all}`)),
      // 검수 (UIB2): 체류가 2일 이상 남았으면 다음 날 바로 오르지 않는다 — 그때는 「아래 날수가 지나면」 (체류 1일이면 다음 날 심사라 첫 글 그대로)
      el('div', { class: 'exam-lead', text: waiting ? (ex.dwell > 1 ? `명성은 ${ex.rank} 등급에 닿았습니다. 아래 날수가 지나면 심사를 보고, 그때 조건을 갖추고 있으면 저절로 오릅니다.`
        : `명성은 ${ex.rank} 등급에 닿았습니다. 아래 조건을 갖춘 채 다음 날로 넘어가면 저절로 오릅니다.`)
        : `${ex.rank} 등급에는 명성과 승급 심사가 모두 필요합니다. 심사는 따로 신청하지 않고 날이 넘어갈 때 저절로 보며, 한 번 통과하면 대원이 떠나도 그대로입니다.` }),
      ex.dwell ? el('div', { class: 'exam-dwell', text: `앞 등급에 오른 뒤 ${ex.dwell}일 더 지나야 심사를 봅니다.` }) : null,
      el('ul', { class: 'seal-checklist' }, E.map((cl, i) => {
        const c = ex.clauses[i], li = line(c.have >= c.need, c.text, `— 갖춘 용병단 ${c.have}개`), gaps = c.have >= c.need ? [] : examGaps(cl, c.need - c.have);
        if (gaps.length) li.append(el('ul', { class: 'seal-gaps muted' }, gaps.map((t) => el('li', { text: t }))));
        return li;
      })));
  }
  function sealRows() {
    const s = Game.state, rows = [], gates = [], heldNow = sealHeldList();
    Game.sealCatalog().forEach((seal) => seal.keepers.forEach((f) => {
      // 산의 문 줄(용의 맹약의 둘째 수호 세력)은 부족 연합 자신의 상태만 적고, 맹약 줄 곁에 두지 않는다 (맨 뒤, 큰·작은 봉인 표시 없이)
      const gate = !!seal.gate && seal.keepers.indexOf(f) > 0;
      const c = (s.cornered || {})[f] || {};
      let st = (s.seals || {})[seal.key];
      // 두 자물쇠의 줄은 저마다 자기 쪽에서 생긴 일만 적는다 (Q41): 산의 문이 깨져 재앙이 깨어나면 「부족 연합 · 산의 문 깨짐」이고
      // 맹약 줄은 「깨짐」으로 적지 않는다. 둘이 한 봉인이라는 것이 드러난 뒤(story:titan:1)에만 다른 쪽에서 깨진 것도 함께 적는다
      if (st && seal.gate && st.by !== f && !(st.result === 'rise' && Game.gateLinked())) st = null;
      let state = st ? st.result : c.done ? 'fallen' : c.q > 0 || c.strain>=80 ? 'warn' : c.omen ? 'omen' : 'intact';
      if (st && (st.result === 'resonance' || st.result === 'cracked') && Game.rebelSeal(seal, f)) state = st.result === 'resonance' ? 'resonanceHeld' : 'cracked';
      if (st && st.result === 'scourge' && !Game.regionalHosts().some(x=>x.key===seal.holds)) {
        const lg = (s.scourgeLog || []).filter((x) => x.key === seal.holds && x.end).pop();
        if (lg) state = lg.end === 'slain' ? 'slain' : 'driven';
      }
      if (st && st.result === 'rise' && s.calamity !== seal.holds && (s.calamityLog || []).some((x) => x.key === seal.holds && x.end)) state = 'calmed';
      if (!st && state === 'fallen' && heldNow.some((x) => x.key === seal.key && x.by === f)) state = 'held';   // 큰 봉인 준비 (새 규칙 판): 몰렸지만 버티는 중
      (gate ? gates : rows).push({ f, name: gate ? seal.gate.name : seal.name, state, grade: gate ? 'gate' : seal.grade });
    }));
    return rows.concat(gates);
  }
  // 세계 2 전면전 (js/faction.js startTotalWar): 상대, 날수, 그 세력의 영지 / 패배 문턱, 이길 길(수도)
  function totalWarChip() {
    const s = Game.state, tw = s.totalWar;
    if (!tw || tw.end) return null;
    const F = FACTIONS[tw.f];
    return el('span', { class: 'chip bad', title: `이기면 「해방」: ${PROVINCES[CAPITALS[tw.f]].name}${josa(PROVINCES[CAPITALS[tw.f]].name, '을', '를')} 길드 공략전으로 점령 (다른 세력이 먼저 차지해도 해방). 지면 「패권의 시대」: ${F.short}${josa(F.short, '이', '가')} 영지 ${Game.totalWarLose()}곳 또는 길드 본거지 점령` },
      factionFlag(tw.f, 1), ` 전면전: ${F.short} ${tw.paused ? '(재앙과 싸우는 동안 멈춤)' : `(${s.day - tw.day + 1}일째 · 영지 ${Game.provincesOf(tw.f).length}/${Game.totalWarLose()})`}`);
  }
  // 세계 2 봉인의 속삭임 (M6, js/faction.js): 강해진 세력, 국력 배율, 날수, 영지 / 제패 문턱, 남은 영웅. 「배신자 길드」 표시
  function tiebreakChip() {
    const s = Game.state, tb = s.tiebreak;
    const traitor = Object.keys(s.traitor || {}).filter((f) => !Game.isDestroyed(f));
    const out = [];
    if (tb && tb.f && !tb.end) {
      const F = FACTIONS[tb.f], left = tb.heroes.filter((h) => h.status === 'active');
      // 결판 (주인 결정 2026-12-02 5): 45곳 · 그 세력의 봉인 · 그 세력이 싸운 수호 세력의 봉인. 길의 셋 (6): 적대·편승·방관
      const paused = !!s.calamity;
      out.push(el('span', { class: 'chip bad', title: `결판: ${F.short}${josa(F.short, '이', '가')} 영지 ${WORLD.rules.conquest.at}곳을 쥐거나, ${F.short}${josa(F.short, '이', '가')} 무너져 그 봉인이 깨지거나, ${F.short}${josa(F.short, '과', '와')} 싸우던 수호 세력이 그 전쟁으로 무너져 봉인이 깨질 때. 상관없는 곳의 봉인 붕괴로는 끝나지 않습니다.`
        + `${paused ? ' 재앙과 싸우는 동안에는 새 전쟁을 열지 않습니다.' : ''} ${F.short}의 영웅: ${left.map((h) => h.name).join(', ') || '없음'}. 영웅 토벌로 맞서면 배신자 길드가 되고, ${F.short}의 의뢰를 받으면 영웅이 길드 편에서 싸웁니다.` },
        factionFlag(tb.f, 1), ` 봉인의 속삭임: ${F.short} 국력 ×${+(1 + tb.power).toFixed(2)} (${s.day - tb.day + 1}일째 · 영지 ${Game.provincesOf(tb.f).length}/${WORLD.rules.conquest.at} · 영웅 ${left.length}${paused ? ' · 재앙과 싸우는 동안 전쟁 멈춤' : ''})`));
    }
    traitor.forEach((f) => out.push(el('span', { class: 'chip bad', title: `${FACTIONS[f].name}의 영웅을 꺾었습니다. 이후 ${FACTIONS[f].short} 평판 상한 ${Game.tbRules().traitorCap} (게임이 끝날 때까지). ${FACTIONS[f].short}${josa(FACTIONS[f].short, '이', '가')} 영지 ${WORLD.rules.conquest.at}곳을 쥘 때 수도가 남아 있으면 전면전, 이미 잃었으면 바로 「해방」입니다.` },   // L22: js/faction.js endingDaily (선포 전 수도 상실 → liberationEnding early)
      factionFlag(f, 1), ` 배신자 길드 (${FACTIONS[f].short})`)));
    return out;
  }
  // 제패 문턱에 다가간 세력 (재앙이 없을 때, 문턱의 2/3 이상): 그 세력과 길드가 적대면 엔딩 대신 전면전
  function conquestChip() {
    const s = Game.state, C = WORLD.rules.conquest;
    if (s.calamity || (s.totalWar && !s.totalWar.end)) return null;
    let top = null, n = 0;
    Game.aliveFactions().forEach((f) => { const k = Game.provincesOf(f).length; if (k > n) { n = k; top = f; } });
    if (!top || n < C.at * 2 / 3) return null;
    // D51 B3: 섬멸전 중에는 제패 판정을 미룬다 (js/faction.js endingDaily annihActive) — 칩은 두고 보류를 적는다
    const held = Game.annihActive();
    return el('span', { class: `chip ${n >= C.at - 5 ? 'bad' : 'warn'}`, title: `영지 ${C.at}곳 이상: 제패 결말. 그 세력과 평판이 ${C.hostileAt} 이하이거나 배신자로 낙인찍혔다면 전면전 (그때 그 세력이 수도를 잃은 상태면 바로 「해방」).${held ? ' 지금은 섬멸전 중이라 제패 판정을 미룹니다(섬멸전이 끝나면 다시 판정).' : ''}` },
      factionFlag(top, 1), ` 제패까지: ${FACTIONS[top].short} ${n}/${C.at}${held ? ' · 섬멸전 중 보류' : ''}`);
  }
  function sealPanelV2() {
    const s = Game.state;
    const rebels = Object.values(s.rebellions || {}).filter((rb) => !rb.end);
    const rows = sealRows();
    const omen = rows.some((r) => r.state === 'omen' || r.state === 'warn');
    return el('div', { class: `seal-panel ${omen ? 'omen' : ''}` },
      el('div', { class: 'seal-head' }, el('b', { text: '봉인 상태' }),
        s.resonance && s.calamity ? el('span', { class: 'chip bad', text: `봉인 공명 ×${s.resonance} (재앙 국력 +${Math.round(s.resonance * WORLD.rules.calamity.resonanceMul * 100)}%)` }) : null,
        s.scourge ? el('span', { class: 'chip bad' }, factionFlag(s.scourge.key, 1), ` 재해: ${FACTIONS[s.scourge.key].name} (${s.day - s.scourge.day + 1}일째)`) : null,
        totalWarChip(), conquestChip(), tiebreakChip(),
        rebels.map((rb) => el('span', { class: 'chip bad' }, factionFlag(rb.cult, 1),
          ` ${FACTIONS[rb.cult].short}: ${FACTIONS[rb.hegemon].short} 수도 근처 봉기 (${s.day - rb.day + 1}일째${Game.owner(CAPITALS[rb.hegemon]) === rb.cult ? ' · 수도 함락' : ''})`))),
      el('div', { class: 'small', text: '봉인은 지키는 세력의 땅과 맹세에 뿌리를 둡니다. 수호 세력이 몰리면 봉인이 흔들립니다. 대봉인은 최종 재앙을, 일반 봉인은 지역 재해를 일으킵니다.' }),
      sealGateBox(),
      el('details', { class: 'small muted seal-help' }, el('summary', { text: '몰림이란?' }),
        // D51 C3: 4분의 1 이하는 연속 일수 (js/faction.js cornerDaily c.q — 기준을 벗어난 날 0). 재앙이 깨어 있을 때의 예외는 봉인 정체를 밝히지 않고 뭉뚱그린다
        el('div', { text: Game.yearTurns?`대봉인이 파괴되면 재앙군이 출현합니다. 두 군대가 동시에 일어나면 두 수장을 모두 쓰러뜨려야 합니다.`:`멸망 / 시작 영지 4분의 1 이하(기준 최소 ${WORLD.rules.cornered.quarterMin}곳)로 ${WORLD.rules.cornered.quarterDays}일 연속(중간에 벗어나면 처음부터) / 수도를 잃고 시작 영지 절반 이하 / 반군이 수도 점령. 이미 다른 재앙이 깨어 있으면 보통은 봉인이 깨지지 않고 그 재앙의 기세만 더하지만, 일부 봉인은 나중에 깨질 수 있습니다.` })),
      el('div', { class: 'chips' }, rows.map((r) => {
        const [label, cls] = SEAL_STATE[r.state] || SEAL_STATE.intact;
        return el('span', { class: `chip ${cls}`, title: r.grade === 'great' ? '큰 봉인' : r.grade === 'lesser' ? '일반 봉인' : `${FACTIONS[r.f].name}${josa(FACTIONS[r.f].name, '이', '가')} 지키는 ${r.name}` }, factionFlag(r.f, 1), ` ${FACTIONS[r.f].short} · ${r.name}${r.grade === 'lesser' ? '(일반 봉인)' : ''} ${label}`);
      })));
  }

  // 재앙 세력 / 봉인 상태
  function calamityPanel() {
    const s = Game.state;
    const cal = s.calamity;
    if (!cal) {
      return s.calamityDefeated
        ? el('div', {}, el('div', { class: 'seal-panel' }, el('div', { class: 'seal-head' }, el('b', { text: '봉인 회복' })),
          el('div', { class: 'small', text: `${FACTIONS[s.calamityDefeated].leader}${josa(FACTIONS[s.calamityDefeated].leader, '은', '는')} 쓰러졌습니다. 대륙에 다시 아침이 찾아왔습니다.` })), sealPanelV2())
        : sealPanelV2();
    }
    const F = FACTIONS[cal];
    const provs = Game.provincesOf(cal);
    const fin = s.contracts.find((c) => c.final);
    // 봉인 상태는 재앙 그림 옆 좁은 칸이 아니라 그 아래 전체 폭에 (12-05 검토: 휴대폰에서 180px 칸에 갇혀 낱말마다 줄이 바뀌었다)
    return el('div', {}, el('div', { class: 'calamity-panel', style: `--fc:${F.color}` },
      el('div', { class: 'portrait-wrap' }, Art.img(Art.idOf.boss(cal), 'big-portrait art-portrait') || enemyEmblem(F.leader, 80, 'big-portrait enemy-ic') || Sprites.clone(Sprites.monster(F.leader, 4, 0), 'big-portrait')),
      el('div', { class: 'grow' },
        el('div', { class: 'cal-name' }, factionFlag(cal, 2), ` ${F.name} — ${F.leader}`),
        el('div', { class: 'small', text: F.desc }),
        el('div', { class: 'chips' },
          el('span', { class: 'chip bad', text: `국력 ${Game.strength(cal)} (매일 증가)` }),
          el('span', { class: `chip ${provs.length >= Game.darknessAt() - 2 ? 'bad' : 'warn'}`, text: `점령 ${provs.length}/${Game.darknessAt()} (도달 시 암흑시대)` }),
          el('span', { class: 'chip', text: `${s.day - s.calamityDay + 1}일째` })),
        fin?.endgame ? el('div',{class:'row-inline'},
          el('span',{class:'small',text:armyLabel(fin)}),
          ...s.contracts.filter(c=>c.endgame).map(c=>el('button',{class:'btn small primary',text:Game.finalPattern(c).name,onclick:()=>openDispatch(c)})))
        : fin ? el('div', { class: 'row-inline' },
          Game.battleMode() ? el('span', { class: 'small', text: `최종 결전 난이도 ★${fin.level}` })
            : el('span', { class: 'small', text: `최종 결전 요구 전투력 ${fin.req} — 재앙의 영토를 빼앗을수록 낮아집니다.` }),
          el('button', { class: 'btn small primary', text: '최종 결전', onclick: () => openDispatch(fin) })) : null,
        fin ? deathWarning(fin) : null)),
    sealPanelV2());
  }

  let minorFoldOpen = false;   // 세력 탭: 작은 세력 줄을 펼쳐 두었는지 (다시 그려도 유지)
  function openWarChest() {
    const s = Game.state, cal = s.calamity;
    if (!Game.warChestOpen()) return;
    const targets = Game.warChestTargets();
    const rows = targets.map(f => el('section', { class: 'card' }, factionTag(f),
      el('div', { class: 'row-inline' }, Game.warChestOptions(f).map(o =>
        el('button', { class: 'btn small guard', disabled: o.reason ? 'disabled' : null,
          onclick: () => { if (Game.donateWarChest(f, o.tier, cal)) UI.closeModal(); } },
        el('b', { text: o.label + ' · ' + goldNum(o.gold) + '금' }),
        el('div', { text: '국력 ' + o.mod + ' · 평판 +' + o.gain }),
        o.reason ? el('div', { text: o.reason }) : null)))));
    UI.openModal(el('div', { class: 'war-chest' },
      el('h2', { text: '군자금 헌납' }),
      el('p', { class: 'small', text: FACTIONS[cal].name + '의 국력을 낮추고 지원한 세력의 평판을 높입니다. ' +
        '길드 전체에서 ' + WAR_CHEST_COOLDOWN + '일에 한 번, 재앙마다 국력을 최대 ' + WAR_CHEST_LIMIT + '까지 낮출 수 있습니다.' }),
      el('p', { class: 'small', text: '보유 금화 ' + goldNum(s.gold) + ' · 이번 재앙 국력 감소 ' +
        Math.abs(s.warChest?.given?.[cal]?.mod || 0) + '/' + WAR_CHEST_LIMIT }),
      rows.length ? el('div', { class: 'list' }, rows) : el('p', { text: '지금은 지원할 세력이 없습니다.' }),
      el('div', { class: 'modal-actions' }, el('button', { class: 'btn', text: '닫기', onclick: UI.closeModal }))));
  }

  function factionOverview(root) {
    const s = Game.state, live = Game.aliveFactions();
    const hostile = live.filter(f => Game.standingState(Game.standing(f)).label === '적대');
    const trusted = live.filter(f => Game.standing(f) >= 45);
    const bar = overviewRow({ class: 'overview-row faction-overview', role: 'group', 'aria-label': '판도 한눈' },
      el('b', { class: 'small', text: '판도 한눈' }));
    function add(text, target, enabled, color) {
      const btn = overviewButton(text, () => {
        const node = root.querySelector(target);
        if (!node) return;
        const fold = node.closest('details');
        if (fold) fold.open = true;
        node.scrollIntoView({ block: 'center' });
      }, { disabled: !enabled });
      if (color) btn.classList.add(color);
      bar.append(btn);
    }
    add('전쟁 ' + s.wars.length, '.war-row', s.wars.length);
    add('길드 적대 ' + hostile.length, '[data-faction="' + hostile[0] + '"]', hostile.length, 'bad');
    add('신뢰 이상 ' + trusted.length, '[data-faction="' + trusted[0] + '"]', trusted.length, 'good');
    add('봉인 흔들림 ' + shakenSeals(), '.seal-panel', true);
    if (s.calamity) add(`재앙: ${FACTIONS[s.calamity].name} · 점령 ${Game.provincesOf(s.calamity).length}/${Game.darknessAt()}`, '.calamity-panel', true);
    return bar;
  }

  T.factions = (root) => {
    GuildChapters.eraPanel(root,'factions');
    const s = Game.state;
    root.append(el('div', { class: 'panel-head' },
      el('h2', { text: '세력' }),
      el('span', { class: 'muted small', text: `평판이 높을수록 혜택이 커지지만 쉽게 깎이고, 깊이 떨어진 평판은 잘 오르지 않습니다. 길드 명성 보정: ${Game.fameShield() === 1 ? '없음' : `평판 하락 -${Math.round((1 - Game.fameShield()) * 100)}%`}` })));
    root.append(factionOverview(root));
    UIEvil.factionStatus(root);
    root.append(calamityPanel());
    if (Game.warChestOpen()) root.append(el('button', { class: 'btn', text: '군자금 헌납', onclick: openWarChest }));
    if (s.wars.length) {
      root.append(el('h3', { class: 'group-title', text: '진행 중인 전쟁' }));
      root.append(el('div', { class: 'list' }, s.wars.map((w) => {
        const pct = 50 + clamp(w.score, -100, 100) / 2;
        return el('div', { class: 'row war-row' },
          el('span', { class: 'war-crest', style: `--fc:${FACTIONS[w.a].color}`, title: FACTIONS[w.a].name }, factionFlag(w.a, 2, true)), el('div', { class: 'grow' },
            el('div', {}, `${FACTIONS[w.a].name} 대 ${FACTIONS[w.b].name}`),
            el('div', { class: 'war-bar' }, el('div', { class: 'war-fill', style: `width:${pct}%;background:${FACTIONS[w.a].color}` }),
              el('div', { class: 'war-rest', style: `background:${FACTIONS[w.b].color}` })),
            el('div', { class: 'small muted', text: `${s.day - w.start + 1}일째 · 전쟁 피로 ${Math.round(w.weariness)} · 전선 ${new Set([...Game.reachable(w.a, w.b), ...Game.reachable(w.b, w.a)]).size}곳` })),
          el('span', { class: 'war-crest', style: `--fc:${FACTIONS[w.b].color}`, title: FACTIONS[w.b].name }, factionFlag(w.b, 2, true)));
      })));
    }
    const factionCard = (f) => {
      const F = FACTIONS[f];
      const v = Game.standing(f);
      const ss = Game.standingState(v);
      const provs = Game.provincesOf(f);
      const generals = Game.generals(f);
      if (Game.isDestroyed(f)) {
        return el('div', { class: 'card faction-card destroyed', style: `--fc:${F.color}` },
          el('div', { class: 'card-head' }, el('div', { class: 'crest-socket' }, factionFlag(f, 4)),
            el('div', { class: 'card-title' }, el('div', { class: 'name', text: F.name }), el('div', { class: 'small bad ic-line' }, uiIcon('skull', 13, '', '☠'), ' 멸망'))),
          el('p', { class: 'small muted desc', text: `「${DOCTRINES[f].motto}」 — 그 외침은 이제 역사 속으로 사라졌습니다.` }));
      }
      // 세력 문장 그림(ui/faction_crests)을 40px 소켓 하나로 통일 (중복 깃발 제거)
      const crestEl = factionCrest(f, 40, 'faction-crest') || factionFlag(f, 4);
      return el('div', { 'data-faction': f, class: `card faction-card ${F.hegemon ? 'hegemon' : ''}`, style: `--fc:${F.color}` },
        el('div', { class: 'card-head' }, el('div', { class: 'crest-socket' }, crestEl),
          el('div', { class: 'card-title' },
            el('div', { class: 'name' }, F.name, F.hegemon ? el('span', { class: 'chip hegemon-chip', text: '패권국' }) : null),
            el('div', { class: 'small muted', text: `국력 ${Game.strength(f)} · 영토 ${provs.length}곳` }))),
        el('p', { class: 'small muted desc', text: F.desc }),
        f==='crown'&&s.ledger?.worldBook?.dynasty.ruler?el('div',{class:'small',text:'국왕 '+s.ledger.worldBook.dynasty.ruler+' · '+s.ledger.worldBook.dynasty.house}):null,
        doctrineBox(f),
        el('details',{class:'ledger-fold'},
          el('summary',{text:'장군 명부 · '+generals.length+'명'}),
          generals.map(GuildChapters.officer)),
        el('div', { class: 'standing' },
          el('span', { class: 'small', text: '평판' }),
          el('div', { class: 'stand-bar' }, el('div', { class: 'stand-mid' }),
            el('div', { class: `stand-fill ${v >= 0 ? 'pos' : 'neg'}`, style: v >= 0 ? `left:50%;width:${v / 2}%` : `left:${50 + v / 2}%;width:${-v / 2}%` })),
          el('span', { class: `stand-label ${ss.cls}`, text: `${ss.label} ${v}` })),
        standingWeightLine(f),
        el('div', { class: 'perks' },
          perkLine(v >= 45, `평판 45 신뢰: ${F.perk.desc}`),
          loanLine(f, 0),
          perkLine(v >= ELITE_AT, `평판 ${ELITE_AT} · 상급 ${ADV_CLASSES[ELITE_JOBS[f].adv].name}`),
          perkLine(v >= ELITE_MASTER_AT, `평판 ${ELITE_MASTER_AT} · 최상급 ${MASTER_CLASSES[ELITE_JOBS[f].master].name}`),
          perkNote(`정예 ${Game.eliteCount(f)}/${ELITE_LIMIT}명 · 정산 때 1명 지원 · 잠재성 90 이상, 긍정 특성 보장 · 평판 0 미만 소환`),
          loanLine(f, 1),
          loanLine(f, 2)),
        el('div', { class: 'chips rel-chips' }, FACTION_KEYS.filter((g) => g !== f && !Game.isDestroyed(g)).map((g) => {
          const rs = Game.relationState(f, g);
          return el('span', { class: `chip ${rs.cls}`, title: `세력 간 관계 ${Game.relation(f, g)}` }, factionFlag(g, 1), ` ${FACTIONS[g].short} ${rs.label}`);
        })));
    };
    root.append(el('h3', { class: 'group-title', text: '세력 목록' }));
    // 큰 세력 6 은 카드로, 작은 세력 4 는 한 줄로 접어 둔다 (펼치면 같은 카드)
    const minors = WORLD.minors;
    root.append(el('div', { class: 'faction-grid' }, FACTION_KEYS.filter((f) => !minors.includes(f)).map(factionCard)));
    if (minors.length) {
      root.append(el('details', { class: 'minor-fold', open: minorFoldOpen || null, ontoggle: (e) => { minorFoldOpen = e.target.open; } },
        el('summary', { class: 'minor-row' }, el('b', { class: 'small', text: '작은 세력' }), minors.map((f) => {
          const ss = Game.standingState(Game.standing(f));
          return el('span', { class: `chip ${Game.isDestroyed(f) ? 'bad' : ''}`, title: FACTIONS[f].name }, factionFlag(f, 1),
            Game.isDestroyed(f) ? [` ${FACTIONS[f].short} `, uiIcon('skull', 13, '', '☠')] : ` ${FACTIONS[f].short} · 영토 ${Game.provincesOf(f).length} · `,
            Game.isDestroyed(f) ? null : el('span', { class: ss.cls, text: `${ss.label} ${Game.standing(f)}` }));
        })),
        el('div', { class: 'faction-grid' }, minors.map(factionCard))));
    }
    const news = s.log.filter((l) => l.kind === 'world').slice(0, 12);
    if (news.length) {
      root.append(el('h3', { class: 'group-title', text: '대륙 소식' }));
      root.append(el('div', { class: 'log' }, news.map((l) => el('div', { class: 'log-line world' }, el('span', { class: 'log-day', text: `${l.day}일차` }), Game.guildText(l.text)))));
    }
  };

  // ───────── 접수대 (옛 모집소, 탭 키 recruit) ─────────
  // 봉인의 속삭임 부장의 소속 배지: 세력 색 칩 「<세력> 소속」 (예전 빨간 「⚔ 적」 — 영웅은 적이 아니라 그 세력 소속이다)
  function tbFactionChip(key) {
    const f = Game.tbFoeFaction ? Game.tbFoeFaction(key) : null;
    if (!f) return el('span', { class: 'chip', text: '봉인의 속삭임' });
    const F = FACTIONS[f];
    return el('span', { class: 'chip faction-chip', style: `--fc:${F.color}`, title: `봉인의 속삭임으로 강화된 ${F.name}의 영웅입니다.` }, factionFlag(f, 1), ` ${F.short} 소속`);
  }
  // 용병대장 한 명의 카드 (영입 현황판용)
  function captainCard(key) {
    const s = Game.state, C = CAPTAINS[key], CC = CAPTAIN_CLASSES[key], cs = s.captains[key];
    // CR: 대장 소문 — 소문은 났지만 아직 연락이 닿지 않은 대장 (📍 소재지·지부 상태·「지도에서 보기」), 굳은 과제 (조건 줄 대신 달성일·떠날 수 있는 줄만)
    const ri = Game.capRumorInfo(key), frozen = Game.capFrozen(cs);
    const statusText = {
      candidate: '창설 후보', locked: '아직 소문이 없음', challenge: Game.capWaitText(key) || (ri ? `소문 — ${ri.contact ? `연락 닿음, ${ri.queue ? '차례가 되면 찾아옴' : '내일 찾아옴'}` : `${ri.shut ? '이웃 지역에' : ri.blocked ? '같은 지역에' : ri.why === 'rank' ? `길드 ${RANKS[PROVINCES[ri.p].tier].name} 등급이 된 뒤 소재지에` : '소재지에'} 지부를 열면 ${Game.capComeShort(ri)}`}` : '영입 과제 진행 중'),   // 영입 자리 (주인 12-08): 과제를 이루고 차례를 기다림
      pursuing: Game.capTrialOn() && !Game.capStoryOut(key) ? (cs.hold ? '마지막 시험 통과 — 맞이하기를 기다림' : cs.tDone != null && Game.capTrialSpec(key) && Game.capTrialSpec(key).last ? '마지막 시험 통과 — 입단 준비금을 기다림' : `영입 시험 중 (${Math.min((cs.ch || 0) + 1, (C.chapters || []).length)}/${(C.chapters || []).length})`)   // (§6.4.2) 영입 시험
        : Game.capEventOn() && !Game.capStoryOut(key) ? '영입 이야기 진행 중' : `영입 의뢰 진행 중 (${cs.ch}/${(C.chapters || []).length}장)`,
      joined: '합류', lost: cs.why === 'oath' ? '서약으로 등 돌림' : cs.why ? `떠남 — ${cs.why}` : '영입 불가',
      // 세계 2 봉인의 속삭임 (M6): 강화된 세력의 영웅(부장)으로 나섰다 (상태 키 'foe' 는 저장 호환 때문에 그대로). 꺾고 「영입」 갈래를 고르면 「속삭임 끊기」 의뢰 뒤 합류
      foe: Game.tbFoeText ? Game.tbFoeText(key) : '봉인의 속삭임 — 강화된 세력의 영웅 (부장)',
    }[cs.status];
    const lookOf = { cls: CC.style, cap: key, ...C.look };
    const challenge = CAPTAIN_CHALLENGES[key], battle = Game.battleMode();
    const lostStanding = battle && challenge && challenge.conds.some((c) => c.t === 'standing' && c.min != null && Game.isDestroyed(c.f));
    const ch = challenge && (cs.status === 'challenge' || cs.status === 'locked' || cs.status === 'lost' && lostStanding)
      ? Game.challengeOf(key) : null;
    return el('div', { class: `card cap-card st-${cs.status}`, 'data-cap': key },
      el('div', { class: 'card-head' },
        el('div', { class: 'portrait-wrap' }, UI.h.artPortrait(Art.idOf.captain(key), lookOf)),
        el('div', { class: 'card-title' },
          el('div', { class: 'name' }, C.name, el('span', { class: 'muted small', text: ` ${C.title}` })),
          el('div', { class: 'sub' }, el('span', { class: 'role-badge captain' }, uiIcon('crown', 13, '', '♛'), ' 대장'), ' ',
            cs.status === 'foe' ? tbFactionChip(key) : null, cs.status === 'foe' ? ' ' : null,   // 봉인의 속삭임 부장: 「<세력> 소속」 (주인 결정 2026-12-02 6)
            el('span', { class: 'cls adv', text: CC.name })),
          el("div", { class: `small cap-status s-${cs.status}`, text: statusText }))),
      ri ? el('div', { class: 'small cap-loc' },
        el('span', { class: ri.contact ? 'good' : 'warn' }, `📍 ${Game.capRumorLocText(key)}`, ri.can && !ri.own ? [' ', icon('coin', 1), ` ${goldNum(ri.cost)}`] : null),
        el('button', { class: 'btn small', type: 'button', onclick: () => UI.nav.province(ri.p) }, '지도에서 보기'),
        // CR (Q95): 막힌 소재지 — 지금 지부를 열 수 있는 영지로 (연락이 닿았거나 지부·본거지가 있으면 없음)
        Game.capRumorAlt(key) ? el('button', { class: 'btn small cap-alt', type: 'button', onclick: () => UI.nav.province(Game.capRumorAlt(key)) }, `${PROVINCES[Game.capRumorAlt(key)].name} 보기 ▶`) : null) : null,
      // COST · Q97-2: 같은 지역에 지부가 있어도 이 영지에 직접 열어야 하는 까닭 (Game.capRumorNoProxy)
      ri && Game.capRumorNoProxy(key) ? el('div', { class: 'small muted cap-noproxy', text: Game.capRumorNoProxy(key) }) : null,
      // 영입 난이도 (주인 12-05 「대장 유닛의 책정된 영입 난이도 표기」): 시기 대장은 과제 단(tier 1–4), 창설 후보는 창설 난이도 — 무엇을 노릴지 계산하게
      challenge ? el('div', { class: 'small cap-diff' }, el('span', { class: 'tag cap-diff-tag', title: CAPTAIN_TIER_DESC[challenge.tier] },
        `영입 난이도 ${'★'.repeat(challenge.tier)}${'□'.repeat(4 - challenge.tier)} ${challenge.tier}단`), CAPTAIN_MERIT.on ? UI.h.tipMark(UI.h.glossTip('merit'), '공적 설명') : null, el('span', { class: 'muted', text: ` ${CAPTAIN_TIER_DESC[challenge.tier]}` }))
        : STARTER_DIFFICULTY[key] ? el('div', { class: 'small cap-diff' }, el('span', { class: 'tag cap-diff-tag', text: `창설 난이도 ${STARTER_DIFF_NAMES[STARTER_DIFFICULTY[key]]}` })) : null,
      // 단별 합류 보상 (CAPTAIN_MERIT, plan v2.3 — 꺼져 있으면 안 보임): 과제를 쫓기 전에 보이게
      CAPTAIN_MERIT.on && challenge && cs.status !== 'joined' && cs.status !== 'lost' ? (() => {
        const txt = Game.captainMeritText(key), pay = Game.captainMerit(key).pay;
        return el('div', { class: 'small cap-merit', text: `${challenge.tier}단 — 합류 때 ${txt || '보상 없음'}${pay !== 1.3 ? ` · 영입 의뢰 금화 ×${pay}` : ''}` });
      })() : null,
      // L10 C1: 게임 시작부터 센 누적 (s.track 괴물·마법·습격·공성·방첩·결전·재앙 의뢰 성공, s.bossDefeated) — 공개 전에 완료한 것도 든다. 첫 그런 줄에 한 번만
      //  (도박꾼 계열 gambles·bigGambles 는 공개 뒤만 — 그 줄 글이 따로 말함, 연속 streak 은 누적이 아님)
      ch ? el('div', { class: 'challenge small' },
        el('div', { class: 'challenge-name' }, el('b', { text: `과제 「${ch.name}」` }), cs.wait != null && cs.status === 'challenge' ? el('span', { class: 'good', text: ' 달성 — 차례를 기다림' })
          : frozen ? el('span', { class: 'good', text: ` 달성 (${cs.ready}일차) — 조건이 굳음` }) : ch.ok ? el('span', { class: 'good', text: ' 달성!' }) : null),
        ch.conds.map((c, i) => {
          const cd = challenge.conds[i] || { t: 'apart' }, standing = battle && cd.t === 'standing';
          // CR: 굳은 과제는 아직 떠날 수 있는 줄(맞수·세력 존속·우호 평판의 멸망)만 — 나머지 조건은 그날 채워 굳었다
          if (frozen && !(cd.t === 'apart' || cd.t === 'alive' || (cd.t === 'standing' && cd.min != null))) return null;
          const cum = (x) => (x.t === 'stat' && !GAMBLE_KEYS.includes(x.k) && x.k !== 'streak') || x.t === 'bosses';
          const cumNote = cum(cd) && challenge.conds.findIndex(cum) === i ? ' (지금까지 완료한 것 포함)' : '';   // L10 C1
          const unavailable = standing && c.dead;
          // 최대형(적대 요구) 조건은 세력이 멸망해도 충족으로 남는다 (captains.js evalCond)
          const text = standing ? `${c.text} · ${unavailable ? '세력 멸망으로 영입 불가' : cd.min != null ? '세력이 멸망하면 영입 불가' : '세력이 멸망해도 충족'}` : c.text;
          return el('div', { class: unavailable ? 'bad' : c.ok ? 'good' : c.dead ? 'bad' : 'muted',
            text: `${unavailable ? '×' : c.ok ? '◆' : c.dead ? '×' : '·'} ${text}${cumNote}` });
        })) : null,
      el('div', { class: 'small muted', text: CC.desc }),
      UI.h.skillList({ actives: CC.acts.map((b) => ({ name: b.name, battle: describeBattle(b) })),
        passive: { name: CC.lead.name, desc: `지휘: ${describeLead(CC.lead, battle)}`, lead: true }, passives: CC.lead.p ? [passiveLine(CC.lead.p)] : [], ult: ultLine(key) }, { compact: true }),
      Game.scoutOn() && Game.capScoutLine(key) ? el('div', { class: 'small warn', text: Game.capScoutLine(key) }) : null,   // (P2) 소문 대장 발견 대기
      cs.status === 'pursuing' && Game.capTrialOn() && !Game.capStoryOut(key) ? capTrialFoot(key)   // 스카우팅 판 영입 시험 (§6.4.2)
        : cs.status === 'pursuing' && Game.capEventOn() && !Game.capStoryOut(key) ? capEventFoot(key)   // (P2) 스카우팅 판 영입 이야기 (§6.4.1, mode 'story')
        : cs.status === 'pursuing' && C.chapters[cs.ch] ? el('div', { class: 'small warn', text: `다음: 「${C.chapters[cs.ch].title}」 — ${PROVINCES[C.chapters[cs.ch].province].name}` }) : null);
  }
  // (P2) 영입 이야기 한 줄 — 「영입 이야기 2/2 「…」 — 3일 뒤」, 맞수 대기면 「이 대장을 맞이하기」
  function capEventFoot(key) {
    const s = Game.state, C = CAPTAINS[key], cs = s.captains[key], n = C.chapters.length;
    if (cs.hold) {
      const riv = Game.capEventRivals(key), names = Game.apartText(riv), cn = `${C.name}${josa(C.name, '과', '와')}`;
      // 맞수가 하나면 「둘 가운데 한 명」, 여럿이면(엘프 편 대장 대 교단 편 셋) 이 대장을 맞이할 때 떠나는 쪽을 그대로 적음
      return el('div', { class: 'cap-event-hold' },
        el('div', { class: 'small warn', text: riv.length === 1 ? `갈림길 — ${cn} ${names} 가운데 한 명만 맞이할 수 있습니다. 맞이하지 않은 쪽은 떠납니다.`
          : `갈림길 — ${cn} ${names}${josa(names, '은', '는')} 함께 맞이할 수 없습니다. ${C.name}${josa(C.name, '을', '를')} 맞이하면 ${names}${josa(names, '은', '는')} 떠납니다.` }),
        el('button', { class: 'btn primary small', onclick: () => UI.confirmBox(`${C.title} ${C.name}${josa(C.name, '을', '를')} 맞이할까요? ${names}${josa(names, '은', '는')} 떠납니다.`,
          () => { if (Game.capEventJoin(key)) UI.toast(`${C.name}${josa(C.name, '이', '가')} 합류했습니다.`); Game.emit(); }) }, '이 대장을 맞이하기'));
    }
    const ch = C.chapters[Math.min(cs.ch, n - 1)], left = Game.capEventLeft(key);
    return el('div', { class: 'small warn', text: `영입 이야기 ${Math.min(cs.ch + 1, n)}/${n} 「${ch.title}」 — ${left ? `${left}일 뒤` : '오늘'}${cs.ch >= n - 1 ? ' · 그 뒤 합류' : ''}` });
  }

  // 영입 시험 진척 한 줄 (§10): 「시험 1/2 「늑대왕의 흔적」 · 0/1」 / 「마지막 시험 2/2 「숲 끝의 사냥」 · 0/1 · 실패 1번」 (short: 제목 없이 — 스카우트 ★ 특별 카드)
  function capTrialProgress(key, short) {
    const cs = Game.state.captains[key], sp = Game.capTrialSpec(key);
    if (!sp) return '';
    return `${Game.capTrialName(sp)}${short ? '' : ` 「${sp.ch.title}」`} · 성공 ${Math.min(sp.tp, sp.need)}/${sp.need}건${!short && cs.tf ? ` · 실패\u00a0${cs.tf}번` : ''}`;   // L10 T2: 단위 (앞은 단계 번호, 뒤는 그 단계 승리 수)
  }
  // 이 대장을 맞이하는 단추 (갈림길 — 멈춘 대장만, 확인 한 번, 금화 없음)
  function capWelcomeBtn(key) {
    const C = CAPTAINS[key];
    return el('button', { class: 'btn primary small', onclick: () => {
      const gone = Game.capTrialDepartureText(key);
      UI.confirmBox(`${C.title} ${C.name}${josa(C.name, '을', '를')} 맞이할까요?${gone ? ` ${gone}` : ''}`,
        () => { if (Game.capEventJoin(key)) UI.toast(`${C.name}${josa(C.name, '이', '가')} 합류했습니다.`); Game.emit(); });
    } }, '이 대장을 맞이하기');
  }
  // 영입 자리 갈림길 (주인 12-08): 멈춘 대장 key 를 보내고 차례를 기다리는 맞수 q 의 시험 받기 (확인 한 번)
  function capPassBtn(key, q) {
    const A = CAPTAINS[key].name, Q = CAPTAINS[q].name;
    // L10 C5: 시험 받기 = 맞수가 찾아와 첫 시험부터 (capTrialPass → capVisit) — 바로 합류하지 않는다
    return el('button', { class: 'btn small', onclick: () => UI.confirmBox(`${A}${josa(A, '을', '를')} 보내고 ${Q}의 시험을 받을까요? ${A}${josa(A, '은', '는')} 떠나고, ${Q}${josa(Q, '이', '가')} 찾아와 첫 시험부터 냅니다 (바로 합류하지 않음).`,
      () => { if (Game.capTrialPass(key, q)) UI.toast(`${A}${josa(A, '이', '가')} 떠났습니다. ${Q}${josa(Q, '이', '가')} 찾아옵니다.`); Game.emit(); }) }, `${A}${josa(A, '을', '를')} 보내고 ${Q}의 시험 받기 (바로 합류하지 않음)`);
  }
  // 영입 시험 발 (§6.4.2 §10): 진척 · 요구 · 갈림길 경고 · 입단 준비금 (fee>0 만) / 멈췄으면 갈림길 블록과 「이 대장을 맞이하기」
  function capTrialFoot(key) {
    const s = Game.state, C = CAPTAINS[key], cs = s.captains[key], sp = Game.capTrialSpec(key);
    if (!sp) return null;
    const departure = Game.capTrialDepartureText(key);
    if (cs.hold) {
      return el('div', { class: 'cap-event-hold' },
        el('div', { class: 'small warn', text: `마지막 시험 통과 — ${departure || '맞이하는 순간 합류합니다.'}` }),
        capWelcomeBtn(key), ...Game.capQueuedRivals(key).map((q) => capPassBtn(key, q)));
    }
    const fee = sp.fee, owe = fee > 0 && !cs.feePaid, done = cs.tDone != null && sp.last;
    const out = [el('div', { class: 'small warn', text: done ? `${Game.capTrialName(sp)} 「${sp.ch.title}」 통과${owe ? (Game.capTrialPassWay(key) === 'feeFork' ? ' — 입단 준비금을 내면 갈림길에서 맞이할 대장을 고릅니다' : ' — 입단 준비금을 내면 바로 합류합니다') : ''}` : capTrialProgress(key) })];
    if (!done) {
      out.push(el('div', { class: 'small muted', text: Game.capTrialText(key, true) }));   // UIB2 (Q123 #6): 셈 시작일
      // Q79: 시험 조건에 맞는 의뢰로 바로 (capTrialHit + capTrialHitAtReturn — 칩은 넓힌 시험 1을 뺌). 0건이어도 누르면 조건과 「지금 0건」을 본다
      // Q87: 아직 셈 대상이 아닌 시험(옛 저장의 이야기 영입은 첫 밤에 시험으로 바뀜 · 옛 이야기 의뢰가 나가 있음)은 단추 대신 언제부터 세는지
      if (!Game.capTrialKeys().includes(key)) {
        out.push(el('div', { class: 'small muted', text: Game.capStoryOut(key) ? '나가 있는 이야기 의뢰가 끝나면 시험 의뢰를 셉니다.' : '다음 날부터 조건에 맞는 의뢰를 셉니다.' }));
      } else {
        const n = trialHits(key).length;
        out.push(el('button', { class: 'btn small', type: 'button', 'data-fkey': `trial-${key}`, onclick: () => UI.nav.trial(key) }, n ? `조건에 맞는 의뢰 보기 (${n}건)` : '조건에 맞는 의뢰 보기 (지금 0건)'));
      }
    }
    if (departure) out.push(el('div', { class: 'small warn', text: `갈림길 — ${departure}` }));
    if (fee > 0) {
      if (cs.feePaid) out.push(el('div', { class: 'small good', text: '입단 준비금 ✓' }));
      else {
        const poor = s.gold < fee;
        out.push(el('div', { class: 'small muted', text: `입단 준비금 금화 ${goldNum(fee)} — 숙소·장비 마련${poor ? ' · 금화 부족' : ''}` }));
        out.push(el('button', { class: 'btn primary small', disabled: poor ? 'disabled' : null, onclick: () => UI.confirmBox(`입단 준비금 금화 ${goldNum(fee)}${josa(fee, '을', '를')} ${C.name}에게 건넬까요? 돌려받지 않습니다.`,
          () => { if (Game.capTrialPay(key) && s.captains[key].status === 'joined') UI.toast(`${C.name}${josa(C.name, '이', '가')} 합류했습니다.`); Game.emit(); }) }, `입단 준비금 금화 ${goldNum(fee)} 내기`));
      }
    }
    return el('div', { class: 'cap-event-hold' }, ...out);   // 기존 칸 (세로 6px 간격) — 새 CSS 없음
  }

  // Q114-3: 접수대 맨 위 「영입 시험 중」 줄 — 셈 대상 대장(capTrialKeys: 이미 찾아와 시험을 내는 대장만)마다 진척과
  // 대장 카드의 「조건에 맞는 의뢰 보기」와 같은 단추 (UI.nav.trial). 대장 이름·진척·건수는 대장 카드에 이미 보이는 것만 — 시험 조건 글은 카드에
  function trialShortcuts() {
    if (!Game.capTrialOn()) return null;
    const keys = Game.capTrialKeys();
    if (!keys.length) return null;
    return el('div', { class: 'trial-short' }, keys.map((key) => {
      const n = trialHits(key).length;
      return el('div', { class: 'trial-short-row' },
        el('span', { class: 'small grow' }, el('b', { class: 'warn', text: '영입 시험 중 ' }), `${CAPTAINS[key].name} · ${capTrialProgress(key, true)}`),
        el('button', { class: 'btn small', type: 'button', 'data-fkey': `trial-short-${key}`, onclick: () => UI.nav.trial(key) }, n ? `조건에 맞는 의뢰 보기 (${n}건)` : '조건에 맞는 의뢰 보기 (지금 0건)'));
    }));
  }

  // 용병대장 영입 현황: 창설 + 시기별 영입 과제
  function captainRoster() {
    const s = Game.state, r = Game.rankIndex();
    const box = el('div', { class: 'cap-roster' });
    box.append(el('div', { class: 'cap-phase done' },
      el('div', { class: 'cap-phase-head' }, el('b', { text: '창설' }), el('span', { class: 'small muted', text: ` 첫 용병대장 (${STARTER_CAPTAINS.length}명 중 하나)` })),
      el('div', { class: 'cap-pair' }, STARTER_CAPTAINS.filter((k) => s.captains[k].status !== 'lost').map((k) => captainCard(k))),
      el('div', { class: 'small muted', text: `떠난 후보: ${STARTER_CAPTAINS.filter((k) => s.captains[k].status === 'lost').map((k) => `${CAPTAINS[k].name}(${CAPTAIN_CLASSES[k].name})`).join(', ')}` })));
    CAPTAIN_PHASES.forEach((ph) => {
      const st = s.phases[ph.key], captains = Game.phaseCaptains(ph);
      const joined = captains.filter((k) => s.captains[k].status === 'joined').length;
      // 소문 전에도 목표를 공개한다. 소재지는 실제 소문이 난 뒤 표시한다.
      const hidden = captains.filter((k) => Game.capHidden(k) && s.captains[k].status !== 'lost').length;
      const head = el('div', { class: 'cap-phase-head' }, el('b', { text: `${ph.name} 영입 과제` }),
        el('span', { class: 'small muted', text: st === 'locked' ? ` 길드 등급 ${RANKS[ph.rank].name} 달성 시 활성화 (현재 ${RANKS[r].name})`
          : Game.capRumorOn() ? ` 합류 ${joined}/${captains.length}명${hidden ? ` · 아직 소문 없는 대장 ${hidden}명` : ''}`
          : ` 합류 ${joined}/${captains.length}명 · 과제는 서로 부딪히니 어떤 대장을 노릴지 고르세요` }));
      // 진행 중 → 영입 의뢰 중 → 합류 → 떠남 순
      const order = { pursuing: 0, foe: 0, challenge: 1, locked: 1, joined: 2, lost: 3 };
      const rank = (k) => order[s.captains[k].status] - (s.captains[k].wait != null && s.captains[k].status === 'challenge' ? 0.5 : 0)   // 차례를 기다리는 대장은 과제 앞
        + (s.captains[k].status === 'challenge' && s.captains[k].wait == null && !Game.capRumorInfo(k) ? 0.25 : 0);   // CR: 소문 대장(소재지) → 옛 저장의 과제 중 대장 순
      const list = captains.filter((k) => !Game.capHidden(k)).sort((a, b) => rank(a) - rank(b));
      const guide = hidden ? el('details',{class:'career-book rumor-guide'},
        el('summary',{text:'소문 발동 조건 · '+hidden+'명'}),
        el('p',{class:'muted small',text:'해당 등급에서 조건을 모두 채우면 다음 해부터 영입 자리가 빌 때 순서대로 판정합니다. 각 '+Math.round(CAP_RUMOR.p*100)+'%, '+CAP_RUMOR.pity+'번째부터 우선 확정 · 연 '+CAP_RUMOR.perDay+'명. 소재지는 소문이 난 뒤 공개됩니다.'}),
        ...captains.filter(k=>Game.capHidden(k)&&s.captains[k].status!=='lost').map(k=>{
          const cs=s.captains[k], ch=Game.challengeOf(k);
          if (!ch) return null;
          return el('div',{class:'card small'},
            el('b',{text:CAPTAINS[k].name+' · '+ch.name}),
            el('div',{class:'warn',text:st==='locked'?'길드 '+RANKS[ph.rank].name+'부터':cs.ready!=null?'조건 달성 · 소문 대기 '+(cs.rw||0)+'회':ch.ok?'조건 충족':'진행 중'}),
            ...ch.conds.map(cd=>el('div',{class:cd.dead?'bad':cd.ok?'good':'muted',text:(cd.dead?'× ':cd.ok?'✓ ':'· ')+cd.text})));
        })) : null;
      // Q67: data-phase — 영입 과제 알림의 「접수대에서 대장 보기 ▶」가 그 시기 과제로 스크롤한다
      box.append(el('div', { class: `cap-phase ${st}`, 'data-phase': ph.key }, head, guide, list.length ? el('div', { class: 'cap-pair' }, list.map((k) => captainCard(k))) : null));
    });
    return box;
  }

  // 외부 용병단 시장 (끈 판: 접수대 탭, 스카우팅 판: 시설 탭 사무실 아래 — Game.marketFac())
  function marketSection(root) {
    const s = Game.state, at = Game.marketFac() === 'barracks';
    root.append(el('div', { class: 'panel-head mt', id: at ? 'market' : null },
      el('h2', { text: at ? `사무실 — 용병단 시장 (${s.market.length}곳)` : '용병단 시장' }),
      el('span', { class: 'muted small', text: `2주마다 새 용병단이 찾아옵니다${at ? ` (사무실 ${s.facilities.barracks}단계: ${Game.marketCount()}곳 — 증축하면 다음 차례부터)` : ''}. 외부 용병단은 보상 몫을 떼어 가고, 성향에 따라 의뢰를 거부하기도 합니다.` })));
    root.append(s.market.length ? el('div', { class: 'company-grid' }, s.market.map((c) => extCompanyPanel(c, true)))
      : el('p', { class: 'empty', text: '지금은 계약할 수 있는 용병단이 없습니다.' }));
  }

  T.recruit = (root) => {
    GuildChapters.eraPanel(root,'recruit');
    const s = Game.state;
    const full = Game.bedsUsed() >= Game.capacity();
    const lodgingHint = () => el('span', { class: 'small warn', text: Game.bedsFullText() });   // 새 규칙 판은 「여관을 증축하거나 사무실을 늘리세요」
    // 대원 모집: 직업을 골라 뽑는다 (스카우팅 판은 지원자 목록 — scoutPanel)
    const vl = Game.veteranLevel();
    const ts = trialShortcuts();   // Q114-3: 영입 시험 중인 대장이 있으면 접수대 맨 위에 짧은 길 (대장 현황판은 아래에 접혀 있다)
    if (ts) root.append(ts);
    const tutors = tutorLine();
    if (tutors) root.append(tutors);
    if (s.scoutRule) scoutPanel(root, full);
    else {
    root.append(el('div', { class: 'panel-head mt' },
      el('h2', { text: '접수대 — 대원 모집' }),
      // L6: 문장마다 줄을 나눈다 (UI.h.brLines). 특성 효과는 단원 상세 창의 글 (mercCard traitFx — 폰에는 title 이 없다)
      el('span', { class: 'muted small' }, brLines(s.unitRule === 2
        ? ['대원은 뽑을 때 성장률과 범용 특성이 정해지는 용병입니다.', '성장률은 0–120이고, 등급은 F~S입니다. 60이 평균이며, 대장·영웅은 100 이상 성능대로 보장됩니다.',
          '범용 특성은 1~3개입니다(긍정 24·특화 12·부정 24종). 특성의 효과는 단원을 눌러 여는 상세 창에 적혀 있습니다(마우스를 특성에 올려도 보입니다).',
          '아래 능력치는 성장률 60 기준입니다.', '직업을 골라 뽑고, 승급하면서 역할을 정하세요.', `숙련병 레벨은 접수대 단계와 길드 등급에 따라 오릅니다 (현재 레벨 ${vl}).`]
        : s.unitRule
        ? ['대원은 뽑을 때 자질과 성격 특성이 정해지는 용병입니다.', '자질은 E~S이고, 기초 능력치와 성장률에 ×0.8~×1.25가 곱해집니다.', '아래 능력치는 자질 C 기준입니다.',
          '직업을 골라 뽑고, 승급하면서 역할을 정하세요.', `숙련병 레벨은 접수대 단계와 길드 등급에 따라 오릅니다 (현재 레벨 ${vl}).`]
        : [`대원은 능력치 편차가 없는 범용 용병입니다. 직업을 골라 뽑고, 승급하면서 역할을 정하세요. 숙련병 레벨은 접수대 단계와 길드 등급에 따라 오릅니다 (현재 레벨 ${vl}).`]))));
    root.append(el('div', { class: 'unit-grid' }, Object.entries(CLASSES).map(([cls, C]) => {
      const lv1 = { ...C.base, maxHp: C.base.hp };
      const costN = Game.unitHireCost(cls, false), costV = Game.unitHireCost(cls, true);
      // 고용하면 바뀌는 주급 (접수대 단추 값과 같은 기준 — 특성 없음). 자질·특성 판은 뽑힌 특성(탐욕·성실 등)에 따라 달라진다
      const wN = Game.wage({ role: 'unit', cls, level: 1, trait: 'none' }), wV = Game.wage({ role: 'unit', cls, level: vl, trait: 'none' });
      return el('div', { class: 'card unit-card' },
        el('div', { class: 'card-head' },
          el('div', { class: 'portrait-wrap emblem-wrap' }, classEmblem(cls, 44) || UI.h.portrait({ cls, skin: '#f2c9a0', hair: '#5a3720' })),
          el('div', { class: 'card-title' },
            el('div', { class: 'name', text: C.name }),
            el('div', { class: 'small muted', text: `힘 ${lv1.str} · 민첩 ${lv1.dex} · 지력 ${lv1.int} · 체력 ${lv1.maxHp}` }))),
        el('p', { class: 'small', text: C.desc }),
        UI.h.skillList({ actives: [{ name: CLASS_SKILLS[cls].name, battle: describeBattle(CLASS_SKILLS[cls].b), mission: describeFx(CLASS_SKILLS[cls].fx, Game.battleMode()) }] }, { compact: true }),
        el('div', { class: 'small muted', text: `승급: ${PROMOTIONS[cls].map((p) => `${p.name}(${p.p.role}) → ${MASTERS[p.key].map((x) => `${x.name}(${x.p.role})`).join('/')}`).join(' · ')}` }),
        UI.h.wageDelta(0, [['신병', wN], ['숙련병', wV]], s.unitRule ? '뽑힌 특성(탐욕·성실 등)에 따라 주급이 달라질 수 있습니다' : ''),
        // Q67: 고용하면 아래쪽에 「예비 인원에 들어갔습니다 — 용병단 탭에서 배속 ▶」 (UI.nudgeReserve)
        el('div', { class: 'card-foot' },
          el('button', { class: 'btn small guard', disabled: full || s.gold < costN ? 'disabled' : null, onclick: () => UI.nudgeReserve(Game.hireUnit(cls, false)) }, icon('coin'), ` ${goldNum(costN)} 신병 Lv. 1`),
          el('button', { class: 'btn primary small guard', disabled: full || s.gold < costV ? 'disabled' : null, onclick: () => UI.nudgeReserve(Game.hireUnit(cls, true)) }, icon('coin'), ` ${goldNum(costV)} 숙련병 Lv. ${vl}`),
          full ? lodgingHint() : null));
    })));
    }

    // 외부 용병단 시장: 스카우팅 판은 사무실(시설 탭)로 옮겼다 (주인 12-07 답 3) — 여기에는 한 줄 길잡이만
    if (Game.marketFac() === 'tavern') marketSection(root);
    else root.append(el('div', { class: 'row-inline market-moved mt' },
      el('span', { class: 'small muted', text: `용병단 시장(${s.market.length}곳)은 사무실이 맡습니다.` }),
      el('button', { class: 'btn small', onclick: () => jumpTab('facilities', ['#market']) }, '시설 탭 사무실 ▸')));

    // 특별 용병과 세력 정예
    root.append(el('div', { class: 'panel-head mt' },
      el('h2', { text: '접수대 — 특별 용병 · 세력 정예' }),
      el('span', { class: 'muted small' }, brLines(['특별 용병은 고유 직업을 가진 대원입니다. 영입하면 이야기가 시작되고, 장을 마칠수록 대장 못지않게 강해집니다.', `침상 ${Game.bedsUsed()}/${Game.capacity()}`])),
      // (P2) 스카우팅 판: 자격을 얻었지만 아직 소문을 못 찾은 영웅 수 (이름은 숨김 — 보고서가 찾으면 금테 줄)
      s.scoutRule && Game.heroWaiting().length ? el('span', { class: 'small warn', text: `특별 용병 ${Game.heroWaiting().length}명의 소문을 쫓는 중 — 보고서마다 나올 수 있고, 늦어도 ${Game.heroPityDays()}일 뒤엔 주간 목록에 옵니다.` }) : null));
    const grid = el('div', { class: 'grid' });
    root.append(el('p',{class:'small muted',text:`세력 정예는 평판 ${ELITE_AT}부터 상급, ${ELITE_MASTER_AT}부터 최상급이 지원합니다. 세력별 최대 ${ELITE_LIMIT}명입니다. 예비 인원도 포함해 두 번째 세력부터 세력 하나당 길드 전원 전력 −5%, 다른 세력 정예끼리 매년 친밀도 −5.`}));
    const mix = Game.eliteFriction();
    if (mix.power) root.append(el('p',{class:'small warn',text:`정예 ${mix.count}세력 · 길드 전원 전력 −${mix.power}% · 다른 세력 정예끼리 매년 친밀도 −${mix.loss}`}));
    s.recruits.forEach((m) => {
      const cost = Game.hireCost(m);
      const noBed = full && !Game.isCaptain(m);
      const stale = !Game.validElite(m);
      const btn = el('button', { class: 'btn primary small guard', disabled: stale || noBed || s.gold < cost ? 'disabled' : null, onclick: () => { Game.hire(m.id); UI.nudgeReserve(m); } }, icon('coin'), stale ? '파견 조건 변경 · 정산 대기' : ` ${goldNum(cost)} 영입`);
      const card = mercCard(m, { recruit: true, actions: [btn, noBed ? lodgingHint() : null] });
      if (m.hero) { card.classList.add('hero-recruit'); card.dataset.hero = m.hero; }   // (P2) 스카우트 보고서 ★ 카드의 「자세히 ▸」 자리
      const h = m.hero && HEROES[m.hero];
      const desc = m.elite
        ? el('p', { class: 'small desc hero-desc' }, factionFlag(m.elite, 1), ` ${FACTIONS[m.elite].name} 정예 ${Game.eliteCount(m.elite)}/${ELITE_LIMIT}명 · ${m.master?'최상급':'상급'} · 잠재성 ${Game.fieldPotential(m)} · ${TRAITS[m.trait].name} · ${describeTrait(m.trait, Game.battleMode())} · 평판 0 미만 소환`)
        : h
        ? el('p', { class: 'small desc hero-desc' }, `특별 용병 · ${TRAITS[m.trait].name}: ${describeTrait(m.trait, Game.battleMode())}`, h.faction ? el('span', { class: 'muted' }, ` · 연고: ${FACTIONS[h.faction].name}`) : null)
        : null;
      if (m.elite && !stale) {
        const after = Game.eliteFriction(m);
        if (after.power > mix.power) desc.append(el('strong',{class:'warn',
          text:` · 영입 시 길드 전원 전력 −${after.power}% · 다른 세력 정예끼리 매년 친밀도 −${after.loss}`}));
      }
      if (desc) card.insertBefore(desc, card.querySelector('.stats'));
      grid.append(card);
    });
    if (!s.recruits.length) root.append(el('p', { class: 'empty', text: '지금은 찾아온 특별 용병이 없습니다. 길드 등급이 오르면 사연 있는 용병들이 찾아옵니다.' }));
    root.append(grid);

    const joined = Object.values(s.captains || {}).filter((c) => c.status === 'joined').length;
    const capHead = el('div', { class: 'panel-head cap-head' },   // Q67: cap-head — 「접수대에서 대장 보기 ▶」 (기본 판)
      el('h2', { text: `용병대장 (합류 ${joined}명)` }),
      // L6: 메뉴 「플레이 방법」 대장 줄보다 짧게 (UI.h.capDeskHelp — 한 대장씩 줄은 메뉴와 같은 CAP_SLOT_HELP). 스카우팅 판은 이 span 하나를 cap-fold 로 옮긴다 (capHead.lastChild)
      el('span', { class: 'muted small' }, brLines(capDeskHelp())));
    if (!s.scoutRule) { root.append(capHead); root.append(captainRoster()); return; }
    // 스카우팅 판: 대장 현황판(탭 길이의 약 80%)을 기본으로 접어 지원자가 첫 화면에 들어오게 한다 (§4.6 ⑥). 펼친 상태는 다시 그려도 유지
    // Q73: 「진행 n명」은 한 대장씩 규칙과 어긋나 읽혔다 — 영입 중(pursuing)·과제(아직 이루지 못한 challenge)·대기(cs.wait)를 따로 센다. 0 인 칸은 뺀다
    const caps = Object.values(s.captains || {});
    // CR: 소문 판 — 과제 수 대신 소문 난 대장(연락 전)·아직 소문 없는 대장 수 (이름 없음). 옛 저장의 열린 과제(cs.known)는 그대로 「과제」
    const ck = Object.keys(s.captains || {}), rumorOn = Game.capRumorOn();
    const pursuing = caps.filter((c) => c.status === 'pursuing').length, tasks = caps.filter((c) => c.status === 'challenge' && c.wait == null && (!rumorOn || c.known)).length;
    const rumors = rumorOn ? ck.filter((k) => Game.capRumorInfo(k)).length : 0, unheard = rumorOn ? ck.filter((k) => s.captains[k].status === 'challenge' && Game.capHidden(k)).length : 0;
    const queued = Game.capQueue().length;   // 영입 자리 (주인 12-08): 과제를 이루고 차례를 기다리는 대장
    const det = el('details', { class: 'cap-fold mt', ...(capFoldOpen ? { open: '' } : {}) },
      el('summary', { 'data-fkey': 'cap-fold' }, el('span', { class: 'cap-fold-title', text: `용병대장 (합류 ${joined}명${pursuing ? ` · 영입 중 ${pursuing}명` : ''}${tasks ? ` · 과제 ${tasks}명` : ''}${queued ? ` · 대기 ${queued}명` : ''}${rumors ? ` · 소문 ${rumors}명` : ''}${unheard ? ` · 소문 전 ${unheard}명` : ''})` }), el('span', { class: 'small muted cap-fold-hint', text: capFoldOpen ? '접기' : '펼치기' })),
      capHead.lastChild, capFoldOpen ? captainRoster() : null);
    // Q69: 다시 그린 뒤 초점은 새 머리(data-fkey 'cap-fold')로 돌아온다 (js/ui.js restoreFocus — 키보드로 펼치고 바로 Space 로 접을 수 있게)
    det.addEventListener('toggle', () => { if (det.open !== capFoldOpen) { capFoldOpen = det.open; Game.emit(); } });
    root.append(det);
  };
  let capFoldOpen = false;

  // ───────── (P2) 스카우트 보고서 ★ 특별 카드 (§6.2·§6.4.1·§6.5) ─────────
  // 갈림길: 멈춘 대장과 그 맞수를 한 카드에 나란히 — 「이 대장을 맞이하기」(확인 한 번, 금화 없음). 맞수가 아직 이야기 중이면 단추 없이 「n/2 진행 중」
  // 소식: 최근 7일 금테 줄을 얼굴 있는 카드로 — 영웅은 영입 단추(특별 용병 칸과 같은 Game.hire)·「자세히 ▸」, 소문 대장은 영입 이야기 상태·「대장 현황판 ▸」
  // 소문을 쫓는 중: 이름은 숨기고(영웅) 수와 「늦어도 n일 뒤」(보장 주간 목록)만
  function scoutSpecialBlock() {
    const s = Game.state, forks = Game.capEventForks(), news = Game.scoutNewsShown().slice().reverse();
    const waitH = Game.heroWaiting(), waitC = Game.capScoutWaiting(), pityH = Game.heroPityDays();
    if (!forks.length && !news.length && !waitH.length && !waitC.length) return null;
    const face = (k, cap) => {
      if (cap) { const C = CAPTAINS[k], CC = CAPTAIN_CLASSES[k]; return UI.h.artPortrait(Art.idOf.captain(k), { cls: CC.style, cap: k, ...C.look }); }
      const m = s.recruits.find((x) => x.hero === k) || s.mercs.find((x) => x.hero === k);
      return m ? UI.h.artPortrait(Art.idOf.merc(m), m.look) : UI.h.artPortrait(Art.idOf.hero(k), { cls: 'warrior' });
    };
    const capJump = (k) => { capFoldOpen = true; Game.emit(); const c = document.querySelector(`.cap-card[data-cap="${k}"]`); if (c) c.scrollIntoView({ block: 'start' }); };   // 'start' — 카드가 sticky 윗막대 아래에 (html scroll-padding-top)
    // 무리가 셋 이상일 수 있다 (엘프 편 대장 하나 대 교단 편 셋 — 교단 편끼리는 맞수가 아님): 「한 명만」은 둘일 때만, 확인 글은 실제로 떠나는 맞수만
    // 영입 시험 (§6.4.2): g 는 멈춘(마지막 시험을 통과한) 대장만 — 아직 시험 중인 맞수는 단추 없이 진척 칩으로 곁에 보인다
    const trialFork = (g) => {
      const rest = [...new Set(g.flatMap((k) => Game.capEventRivals(k)))].filter((k) => !g.includes(k));
      const queued = [...new Set(g.flatMap((k) => Game.capQueuedRivals(k)))].filter((k) => !g.includes(k) && !rest.includes(k));   // 영입 자리: 차례를 기다리는 맞수
      const all = [...g, ...rest, ...queued];
      return el('div', { class: 'card scout-special scout-fork' },
        el('div', { class: 'scout-special-tag', text: all.length === 2 ? '★ 갈림길 — 한 명만 맞이할 수 있습니다' : '★ 갈림길 — 맞수끼리는 함께 맞이할 수 없습니다' }),
        el('div', { class: 'small muted', text: `마지막 시험을 통과한 대장은 맞이하는 순간 합류합니다 (금화 없음). 대장마다 떠나는 맞수가 다를 수 있습니다.${rest.length ? ' 시험 중인 맞수를 마저 지켜본 뒤 고를 수도 있습니다.' : ''}` }),
        el('div', { class: 'scout-fork-row' }, all.map((k) => {
          const C = CAPTAINS[k], held = g.includes(k), departure = held && Game.capTrialDepartureText(k);
          return el('div', { class: 'scout-fork-cap' },
            el('div', { class: 'portrait-wrap scout-special-face' }, face(k, true)),
            el('div', { class: 'grow' }, el('b', { text: C.name }), el('div', { class: 'small muted', text: C.title }),
              CAPTAIN_CLASSES[k].name !== C.title ? el('div', { class: 'small', text: CAPTAIN_CLASSES[k].name }) : null),
            held ? el('div', {},
              capWelcomeBtn(k),
              departure ? el('div', { class: 'small warn', text: departure }) : null)
              : queued.includes(k) ? el('div', {}, el('span', { class: 'chip', text: '차례를 기다림' }), ...g.filter((h) => Game.capQueuedRivals(h).includes(k)).map((h) => capPassBtn(h, k)))
              : el('span', { class: 'chip', text: capTrialProgress(k, true) }));
        })));
    };
    const forkCard = (g) => Game.capTrialOn() ? trialFork(g) : el('div', { class: 'card scout-special scout-fork' },
      el('div', { class: 'scout-special-tag', text: g.length === 2 ? '★ 갈림길 — 한 명만 맞이할 수 있습니다' : '★ 갈림길 — 맞수끼리는 함께 맞이할 수 없습니다' }),
      el('div', { class: 'small muted', text: '정할 때까지 마지막 이야기 앞에서 기다립니다 (금화 없음).' }),
      el('div', { class: 'scout-fork-row' }, g.map((k) => {
        const C = CAPTAINS[k], cs = s.captains[k], n = C.chapters.length, gone = Game.apartRivals(k).filter((x) => g.includes(x)), gt = Game.apartText(gone);
        const left = Game.capEventLeft(k);
        const btn = cs.hold ? el('button', { class: 'btn primary small', onclick: () => UI.confirmBox(`${C.title} ${C.name}${josa(C.name, '을', '를')} 맞이할까요? ${gt}${josa(gt, '은', '는')} 떠납니다.`,
          () => { if (Game.capEventJoin(k)) UI.toast(`${C.name}${josa(C.name, '이', '가')} 합류했습니다.`); Game.emit(); }) }, '이 대장을 맞이하기')
          : el('span', { class: 'chip', text: `영입 이야기 ${Math.min(cs.ch + 1, n)}/${n} — ${left ? `${left}일 뒤` : '오늘'}` });
        return el('div', { class: 'scout-fork-cap' },
          el('div', { class: 'portrait-wrap scout-special-face' }, face(k, true)),
          el('div', { class: 'grow' }, el('b', { text: C.name }), el('div', { class: 'small muted', text: C.title }),
            CAPTAIN_CLASSES[k].name !== C.title ? el('div', { class: 'small', text: CAPTAIN_CLASSES[k].name }) : null),
          btn);
      })));
    const newsCard = (x) => {
      const cap = x.t === 'cap', k = x.key;
      let tail = null, acts = [];
      if (cap) {
        const C = CAPTAINS[k], cs = s.captains[k], n = (C.chapters || []).length, left = Game.capEventLeft(k);
        tail = cs.status === 'joined' ? '합류함' : cs.status === 'lost' ? '떠남' : cs.status === 'pursuing'
          ? (cs.hold ? '갈림길 — 위에서 맞이하기' : Game.capTrialOn() ? (Game.capStoryOut(k) ? `영입 의뢰 진행 중 (${cs.ch}/${n}장)` : capTrialProgress(k, true))
            : `영입 이야기 ${Math.min(cs.ch + 1, n)}/${n} — ${left ? `${left}일 뒤` : '오늘'}`)
          : Game.capWaitText(k) || (Game.capRumorInfo(k) ? `📍 ${Game.capRumorLocText(k)}` : '곧 길드를 찾아옵니다');   // CR: 소문 대장은 소재지·지부 상태
        acts.push(el('button', { class: 'btn small', onclick: () => capJump(k) }, '대장 현황판 ▸'));
        const ri = Game.capRumorInfo(k);   // CR: 소문 대장 — 그 영지 지도로
        if (ri) acts.push(el('button', { class: 'btn small', type: 'button', onclick: () => UI.nav.province(ri.p) }, '지도에서 보기'));
        const alt = ri ? Game.capRumorAlt(k) : null;   // CR (Q95): 막힌 소재지 — 지금 지부를 열 수 있는 영지로
        if (alt) acts.push(el('button', { class: 'btn small cap-alt', type: 'button', onclick: () => UI.nav.province(alt) }, `${PROVINCES[alt].name} 보기 ▶`));
      } else {
        const m = s.recruits.find((r) => r.hero === k), hs = s.heroes[k];
        if (m) {
          const cost = Game.hireCost(m), full = Game.bedsUsed() >= Game.capacity();
          const hc = HERO_CLASSES[HEROES[k].hcls].name;
          tail = `${hc !== HEROES[k].title ? `${hc} · ` : ''}Lv.${m.level} · 기한 없이 기다림`;
          acts.push(el('button', { class: 'btn small', onclick: () => { const c = document.querySelector(`.hero-recruit[data-hero="${k}"]`); if (c) c.scrollIntoView({ block: 'start' }); } }, '자세히 ▸'));
          acts.push(el('button', { class: 'btn primary small guard', disabled: full || s.gold < cost ? 'disabled' : null, title: full ? Game.bedsFullText() : null, onclick: () => { Game.hire(m.id); UI.nudgeReserve(m); } }, icon('coin'), ` ${goldNum(cost)} 영입`));   // Q67
        } else tail = hs && hs.hired && s.mercs.some((r) => r.hero === k) ? '영입함' : '';
      }
      const T = cap ? CAPTAINS[k] : HEROES[k];
      return el('div', { class: `card scout-special ${cap ? 'cap' : 'hero'}` },
        el('div', { class: 'scout-special-top' },
          el('div', { class: 'portrait-wrap scout-special-face' }, face(k, cap)),
          el('div', { class: 'grow' },
            el('div', { class: 'scout-special-tag', text: cap ? '★ 소문 대장' : '★ 특별 용병' }),
            el('div', {}, el('b', { text: T.name }), el('span', { class: 'small muted', text: ` 「${T.title}」` })),
            el('div', { class: 'scout-special-chips' },
              Game.scoutNewsFav(x) ? el('span', { class: 'chip good', title: '이 특별 용병의 연고 지역 거점 — 소문이 잘 들어옵니다', text: '연고 거점에서 찾음' }) : null,
              x.pity ? (() => { const w = cap ? SCOUT_RULES.capScout.pityWk : SCOUT_RULES.hero.pityWk;
                return el('span', { class: 'chip', title: `다른 곳에서 소문이 잡히지 않아, ${w <= 1 ? '첫' : `${w}번째`} 주간 목록에 찾아왔습니다`, text: '기다린 끝에 찾아옴' }); })() : null,
              tail ? el('span', { class: `chip ${tail === '합류함' || tail === '영입함' ? 'good' : ''}`, text: tail }) : null))),
        // 영웅은 이름·별칭이 바로 위에 있으므로 어디서 왔는지만 (「은빛 숲 지부 스카우트가 소문을 들고 왔습니다.」), 소문 대장은 사연 글까지
        el('div', { class: 'small scout-special-text', text: cap ? x.text : `${x.text.split(' — ')[0]}.` }),
        acts.length ? el('div', { class: 'btns scout-special-acts' }, acts) : null);
    };
    const waits = [];
    if (waitH.length) waits.push(`특별 용병 ${waitH.length}명${pityH != null ? ` — 늦어도 ${pityH}일 뒤` : ''}`);
    waitC.forEach((k) => {
      const left = Math.max(1, SCOUT_RULES.capScout.pityWk - ((Game.scoutWait().caps[k]) || 0)), days = Game.daysToPayday() + (Game.yearTurns ? 1 : 7) * (left - 1);
      waits.push(`소문 대장 ${CAPTAINS[k].name} — ${Game.scoutRegionName(Game.capScoutRegion(k))} 거점·대륙 수배에서 잘 들어옴 · 늦어도 ${days}일 뒤`);
    });
    return el('div', { class: 'scout-news' },
      forks.map(forkCard),
      news.map(newsCard),
      waits.length ? el('div', { class: 'small muted scout-wait', title: '주간 목록·숙련병 스카우트·대륙 수배 때마다 소문이 들어올 수 있고, 오래 안 나오면 주간 목록에 꼭 나옵니다' },
        el('span', { class: 'warn', text: '★ 소문을 쫓는 중: ' }), waits.join(' · ')) : null);
  }

  // ───────── 스카우팅 판 접수대 탭 위 칸 (docs/plans/2026-12-07_scouting_recruit.md §4.6 ①–④, P1: 본거지만) ─────────
  function scoutPanel(root, full) {
    const s = Game.state, sc = Game.scoutState(), wk = Game.scoutWeek() + 1;
    const list = sc.list.slice();
    // 경쟁 → 스카우트(숙련) → 본거지·수소문 순, 같은 무리 안에서는 기한이 짧은 순 (목록 순서는 유지)
    const rank = (p) => (p.rival ? 0 : p.src === 'send' || p.src === 'hunt' ? 1 : 2);
    list.sort((a, b) => rank(a) - rank(b) || a.until - b.until);
    root.append(el('div', { class: 'panel-head mt scout-head' },
      el('h2', { text: `접수대 — 스카우트 보고서 (${wk}주차)` }),
      el('span', { class: `small ${full ? 'warn' : 'muted'}`, text: `침상 ${Game.bedsUsed()}/${Game.capacity()}${full ? ' (가득)' : ''} · ${Game.scoutRankLine()} · 새 지원자 ${Game.payWait()} 뒤` })));
    // Q96-9: 주간 목록 갱신과 각 후보의 기한을 한 줄로 잇는다 (띠 = 성장률 범위)
    root.append(el('p', { class: 'small muted scout-week-note', text: `본거지 주간 목록은 다음 정산 때 갱신됩니다(${Game.payWait()} 뒤). 각 후보는 카드의 기한까지만 머뭅니다. 띠는 가능한 성장률 범위입니다.` }));
    if (full) root.append(el('p', { class: 'small warn scout-full', text: Game.bedsFullText() }));
    // (P2) ★ 특별 카드 (§4.6 ⑩ — 카드 순서 ★ 특별 → 경쟁 → 스태프 → 지원자): 갈림길 맞이하기 · 이번 주 영웅·소문 대장 소식 · 소문을 쫓는 중 한 줄
    const special = scoutSpecialBlock();
    if (special) root.append(special);
    // (P1.5) 길드 스태프 카드 (s.staff 판만): 경쟁 지원자 다음, 다른 지원자 앞 (§4.6 ⑩). 기한이 짧은 순
    const staff = Game.staffOn() ? Game.staffCards().slice().sort((a, b) => a.until - b.until) : [];
    if (staffSeek && STAFF_ROLES[staffSeek] && !staff.some((c) => c.role === staffSeek)) {
      root.append(el('p', { class: 'small warn staff-seek', role: 'status', text: `${STAFF_ROLES[staffSeek].name}: 지금 후보 없음 — 다음 주간 보고서나 스카우트가 도착할 때 다시 보세요` }));
    }
    const rivals = list.filter((p) => p.rival), rest = list.filter((p) => !p.rival);
    // Q67: 「?」·뒷조사 뜻을 title 이 아닌 본문 한 줄로 (390 터치에서도 보이게). 뒷조사 뒤 호가 = 실제 몸값 (Game.prospectAsk —
    // 띠 안 등급 평균·보이는 특성만 넣은 값 → 진짜 등급·모든 특성 값이라 오를 수도 내릴 수도 있다)
    const unknown = list.filter((p) => !p.known);
    if (unknown.length) {
      const q = unknown.some((p) => Game.prospectTraits(p).hidden > 0);
      root.append(el('p', { class: 'small muted scout-legend', text: `${q ? '「?」 = 아직 모르는 숨은 특성 · ' : ''}뒷조사는 정보를 사는 것입니다 — 성장률·숨은 특성이 드러나고, 호가는 실제 몸값으로 바뀌어 오를 수도 내릴 수도 있습니다.` }));
    }
    if (list.length || staff.length) root.append(el('div', { class: 'prospect-grid' }, rivals.map((p) => UI.h.prospectRow(p)), staff.map((c) => UI.h.staffRow(c)), rest.map((p) => UI.h.prospectRow(p))));
    if (!list.length) root.append(el('p', { class: 'empty', text: `이번 주 지원자를 모두 만났습니다. ${Game.payWait()} 뒤 정산 때 새 지원자가 찾아옵니다.` }));
    // 다시 수소문 (주 refresh.max 번)
    const rc = Game.scoutRefreshCost(), rl = Game.scoutRefreshLeft();
    root.append(el('div', { class: 'row-inline scout-refresh' },
      el('button', { class: 'btn small guard', disabled: rl <= 0 || s.gold < rc ? 'disabled' : null,
        title: `이번 주 안에 신병 지원자 ${SCOUT_RULES.refresh.n}명을 더 부릅니다 (주 ${SCOUT_RULES.refresh.max}번)`,
        onclick: () => { const r = Game.scoutRefresh(); if (r) { UI.toast(`신병 지원자 ${r.length}명을 더 찾았습니다.`); Game.emit(); } } },
        icon('coin'), ` ${goldNum(rc)} 다시 수소문`),
      el('span', { class: 'small muted', text: rl > 0 ? `신병 ${SCOUT_RULES.refresh.n}명 · 이번 주 ${rl}번 남음` : '이번 주 수소문을 다 썼습니다' })));
    // 숙련병 스카우트 (P2: 본거지 + 지부 지역 거점 — 한 주에 랭크 표의 거점 수까지, §7.7 한 줄씩) · 대륙 수배 (랭크 B 부터)
    // Q67: 화면 글은 「랭크」 대신 「길드 등급」 (상단 막대와 같은 말)
    const lv = Game.scoutLevel(), cap = Game.scoutSiteCap(), used = Game.scoutSitesUsed(), allSites = Game.scoutSites();
    // L22: 대륙 수배의 스태프 카드는 js/scout.js staffScoutHunt 와 같은 조건일 때만 적는다 — 스태프 판 · 그 등급의 grade.hunt 띠 · hunt.p 1 (늘) ·
    //  시설을 지어 자리가 열린 역할이 하나라도 (makeStaffCard 무게 0 이면 카드 없음). 등급은 도착 날 기준이라 그사이 오르면 생길 수 있다
    const SH = SCOUT_RULES.staff, huntStaff = Game.staffOn() && !!(SH.grade.hunt && SH.grade.hunt[Game.scoutRankHi()])
      && ((SH.hunt && SH.hunt.p) != null ? SH.hunt.p : 1) >= 1 && Game.staffRoles().some((k) => Game.staffSeatOpen(k));
    root.append(el('div', { class: 'panel-head mt' },
      el('h2', { text: '숙련병 스카우트' }),
      // L22·Q106: used/cap 은 거점 수가 아니라 이번 주 보낸 횟수 / 한 주 상한 (js/scout.js scoutSitesUsed·scoutSiteCap)
      el('span', { class: 'muted small' }, brLines([`이번 주 파견 ${used}/${cap}${Game.scoutRankHi() < SCOUT_RULES.rank.sites.length - 1 ? ` (길드 등급 S는 ${SCOUT_RULES.rank.sites[SCOUT_RULES.rank.sites.length - 1]}번)` : ''} · 거점마다 1회`,
        Game.yearTurns ? `대장 제외 직속 3명 이상인 부대 중 최고 평균 Lv.${Game.supplyLevel()} · 접수대 2~5단계에서 평균 Lv.12 이상이면 60~75%를 숙련병 기준에 반영합니다(보정 한도 Lv.36). 접수대 3단계와 평균 Lv.15부터 본거지 정기 모집에 숙련 기준의 80%인 지원자 1명이 포함됩니다.` : `숙련 지원자 레벨은 가장 강한 직속 용병단 대원 평균보다 ${Game.facT().training.ceilGap + SCOUT_RULES.lvGap}레벨 이상 낮습니다(최소 Lv.2). 실제 값은 아래 거점 카드에 있습니다.`,
        `지원자는 ${Game.scoutKeep() + 1}일 머뭅니다(도착일 포함).`]))));
    const sendRow = (site) => {
      const job = Game.scoutPending(site), sent = site === 'hunt' ? Game.scoutHuntedThisWeek() : Game.scoutSentThisWeek(site);
      const hunt = site === 'hunt', I = Game.scoutSiteInfo(site), stop = !hunt && I.door === 'stop';
      const fee = hunt ? Game.scoutHuntCost() : Game.scoutSendCost(site), n = hunt ? SCOUT_RULES.hunt.n : Game.scoutSendCount(site), days = I.days;
      const block = hunt ? Game.scoutHuntBlock() : Game.scoutSendBlock(site);
      const here = list.filter((p) => (hunt ? p.src === 'hunt' : p.src === 'send' && p.site === site));
      let state;
      if (job) state = el('span', { class: 'chip warn scout-state', text: `돌아오는 중 · ${Math.max(1, job.at - s.day)}일 뒤 ${job.n}명` });
      else if (sent) state = el('span', { class: 'chip scout-state', title: `다음 정산(${Game.payWait()} 뒤)부터 다시 보낼 수 있습니다`, text: hunt ? '이번 주 수배함' : '이번 주 보냄' });
      else if (stop) state = el('span', { class: 'chip scout-state muted', text: '닫힘' });
      else state = el('button', { class: 'btn primary small guard', disabled: block || s.gold < fee ? 'disabled' : null, title: block || null,
        onclick: () => { const r = hunt ? Game.scoutHunt() : Game.scoutSend(site); if (r) { UI.toast(`${hunt ? '대륙 수배' : '숙련병 스카우트'} 출발 — ${r.at - s.day}일 뒤 ${r.n}명`); Game.emit(); } } },
        icon('coin'), ` ${goldNum(fee)} ${hunt ? '수배' : '보내기'}`);
      const head = hunt ? el('b', { text: '대륙 수배' }) : el('span', {}, el('b', { text: site === 'home' ? '본거지' : '지부' }), el('span', { class: 'muted', text: ` · ${Game.scoutRegionName(I.region)}` }));
      const line = hunt ? '' : Game.scoutSiteLine(site, true, true);   // Q114-2: 덤은 아래 「총 n명 (… 덤 포함)」에
      const daysText = `${days}일`;
      const sub = job ? `숙련 Lv.${job.lv} 기준 · ${job.n}명이 오는 중`
        : sent ? `다음 정산(${Game.payWait()} 뒤)부터 다시 보낼 수 있습니다`
        : hunt ? `숙련 Lv.${lv} · ${n}명 · 뒷조사까지${huntStaff ? ' · 스태프 1장' : ''} · ${daysText} 뒤`
        : stop ? Game.scoutSiteLine(site)
        : `숙련 Lv.${lv} 기준 · ${Game.scoutSendCountText(site)} · ${daysText} 뒤 도착${line ? ` — ${line}` : ''}${block ? ` · ${block}` : ''}`;
      return el('div', { class: `card scout-send${stop ? ' muted' : ''}` },
        el('div', { class: 'scout-send-top' },
          el('div', { class: 'grow' }, el('div', {}, head), el('div', { class: 'small muted', text: sub })),
          state),
        here.length ? el('div', { class: 'small scout-arrived' }, el('span', { class: 'good', text: `도착 ${here.length}명: ` }),
          here.flatMap((p, i) => [i ? ', ' : null, `${CLASSES[p.cls].name} ${p.name}(${Game.prospectDaysLeft(p)}일`, p.rival ? ' ' : null, p.rival ? el('span', { title: '경쟁 중', text: '⚔' }) : null, ')']), el('span', { class: 'muted', text: ' — 위 지원자 목록' })) : null);
    };
    const sites = allSites.map(sendRow);
    if (Game.scoutHuntOpen()) sites.push(sendRow('hunt'));
    Game.scoutLockedLines().forEach((t) => sites.push(el('p', { class: 'small muted scout-locked', text: t })));
    root.append(el('div', { class: 'scout-sites' }, sites));
  }

  // ───────── 상점 ─────────
  // extra: 판매 버튼 앞에 둘 요소 (창고의 단련 버튼)
  // Q81: 단련·판매(구입)는 .item-actions 한 묶음 — 좁은 화면에서 이름 칸(최소폭)이 모자라면 묶음째 아랫줄 오른쪽으로 (css .item-actions)
  function itemRow(it, price, label, onClick, disabled, extra) {
    return el('div', { class: `row item-row tier-${it.tier}` },
      el('div', { class: 'item-icon' }, itemIcon(it.base, it.tier, 3)),
      el('div', { class: 'grow' },
        el('div', { class: `item-name tier-text-${it.tier}`, title: refineTip(it).trim() || null }, it.name, it.loan ? el('span', { class: 'chip loan', title: '대여품 — 판매·단련 불가' }, factionFlag(it.loan, 1), ' 대여') : null),
        it.lineage ? el('div',{class:'small good',text:Game.heirloomText(it)}) : null,
        it?.rune ? el('div',{class:'small good',text:Game.runeText(it)}) : null,
        it?.deeds ? el('div',{class:'small',text:Game.deedsText(it)}) : null,
        el('div', { class: 'small' }, el('span', { class: 'muted', text: `${SLOT_NAMES[it.slot]} · ` }), bonusText(it.bonus))),
      el('div', { class: 'item-actions' },
        extra || null,
        it.loan ? el('span', { class: 'small muted', text: '판매 불가' })
          : el('button', { class: 'btn small guard', disabled: disabled ? 'disabled' : null, onclick: onClick }, icon('coin'), ` ${goldNum(price)} ${label}`)));
  }

  T.shop = (root) => {
    GuildChapters.eraPanel(root,'shop');
    const market=Game.warMarket(),herbPrice=Game.herbPrice();
    if(market.inflation)root.append(el('p',{class:'small warn',text:'본거지 전시 물가 +'+market.inflation+'% · 장비·약초·주문 제작에 반영됩니다. 원정비는 출격 대상 지역 물가를 따릅니다.'}));
    const s = Game.state;
    root.append(el('div', { class: 'panel-head' }, el('h2', { text: '상점' }),
      el('span', { class: 'muted small', text: `정산·길드 등급 상승·${FACILITIES.forge.name} 증축 때 새 진열 · 다음 진열 상한 ${TIERS[Game.shopTierShown ? Game.shopTierShown() : Game.shopMaxTier()].name.replace(/의$/, '')} 등급${Game.perk('cities') ? ' · 자유 도시 할인 적용' : Game.lmShopCut() ? ' · 의회 회관 할인 적용' : ''}` })));
    if(Game.yearTurns)root.append(el('p',{class:'small muted',text:
      '대장 제외 직속 3명 이상인 부대 중 최고 평균 Lv.'+Game.supplyLevel()+' · 평균 15/25/35와 유통망 2/3/5단계를 함께 달성하면 상점 상한이 최소 3/4/5등급으로 오릅니다. '+(Game.localShopTier()?'다음 진열에 상한 등급 무기·방어구 각 1개 보장. 나머지는 기존 가격대입니다.':'')}));
    root.append(el('div', { class: 'list' }, el('div', { class: 'row item-row' },
      el('div', { class: 'item-icon' }, itemIcon('herb', 0, 3)),
      el('div', { class: 'grow' }, el('div', { class: 'item-name', text: '치료 약초' }), el('div', { class: 'small muted', text: `부상자에게 쓰면 부상량 −3 (복귀가 며칠 당겨지는지는 회복 속도에 따라 다름) · 보유 ${s.herbs}개` })),
      el('div', { class: 'item-actions' },
        el('button', { class: 'btn small guard', disabled: s.gold < herbPrice ? 'disabled' : null, onclick: () => Game.buyHerb() }, icon('coin'), ` ${goldNum(herbPrice)} 구입`)))));
    if (Game.yearTurns) GuildChapters.forge(root,s);
    root.append(el('h3', { class: 'group-title', text: '진열대' }));
    root.append(el('div', { class: 'list' }, s.shop.length ? s.shop.map((it) => {
      const price = Game.shopPrice(it);
      return itemRow(it, price, s.ledger?.contest?.item===it.id&&!s.ledger.contest.done?'가을 선점 전 구입':'구입', () => Game.buy(it.id), s.gold < price);
    }) : el('p', { class: 'empty', text: '모두 팔렸습니다.' })));
    root.append(el('h3', { class: 'group-title', text: `창고 (${s.inventory.length})` }));
    root.append(el('div', { class: 'list' }, s.inventory.length ? s.inventory.map((it) =>
      itemRow(it, Game.sellPrice(it), '판매', () => UI.confirmBox(`${it.name}${josa(it.name, '을', '를')} ${goldNum(Game.sellPrice(it))} 금화에 팔까요?`, () => Game.sell(it.id)), false, refineButton(it))) :
      el('p', { class: 'empty', text: '창고가 비어 있습니다.' })));
    root.append(el('p', { class: 'muted small', text: '장비는 용병단 탭에서 단원을 눌러 장착합니다. 출격 중인 단원은 장비를 바꿀 수 없습니다.' }));
  };

  // 다른 탭의 한 곳으로 건너뛰기 (P1.5 길잡이 단추): 폰은 창 전체가 굴러 setTab 의 #panel.scrollTop = 0 만으로는 중간에 떨어진다.
  // sels 중 처음 찾은 것을 맨 위로, 없으면 창 맨 위로 (setTab 자체는 그대로)
  function jumpTab(t, sels) { UI.nav.jump(t, sels); }   // Q67: 탭 이동 + 스크롤은 js/ui.js nav.jump 하나로

  // Q67: 영입 과제 알림의 「접수대에서 대장 보기 ▶」 — 접수대 탭, (스카우팅 판은 접힌) 대장 구역을 펼치고 그 시기의 과제로 스크롤
  UI.nav.captains = (phase) => {
    capFoldOpen = true;
    jumpTab('recruit', [phase && `.cap-phase[data-phase="${phase}"]`, '.cap-fold', '.cap-head'].filter(Boolean));
  };
  // Q79: 상단 「마감 임박」 칩 → 접수대의 그 대장 카드 (스카우팅 판은 접힌 대장 구역을 펼친다)
  UI.nav.captain = (key) => {
    capFoldOpen = true;
    jumpTab('recruit', [`.cap-card[data-cap="${key}"]`, '.cap-fold', '.cap-head']);
  };
  // CR: 대장 소문의 「지도에서 보기」 (대장 카드·소문 대화) — 지도 탭, 그 영지를 골라 지역을 확대하고 영지 칸(소문 줄·지부 단추)이 보이게
  UI.nav.province = (p) => {
    if (!PROVINCES[p]) return;
    WorldMap.selected = p;
    jumpTab('map', ['.map-layout']);
    WorldMap.focus(p);
  };
  // Q79: 대장 카드의 「조건에 맞는 의뢰 보기」 → 의뢰 탭에서 그 시험에 셀 의뢰만 (capTrialHit + capTrialHitAtReturn — 칩은 넓힌 시험 1을 뺌)
  UI.nav.trial = (key) => { trialFilter = key; jumpTab('contracts', ['.trial-filter']); };
  UI.nav.leave = (t) => {
    if (t !== 'contracts') { trialFilter = null; quick.query=''; quick.instant=false; quick.short = false; quick.go = false; }
    if (t !== 'recruit') staffSeek = null;
    if (t !== 'companies') mgmtFilter = null;
    if (t !== 'map' && mapFilter) {
      mapFilter = null;
      WorldMap.highlight = new Set();
      WorldMap.steadyFronts = false;
    }
  };

  // ───────── 시설 ─────────
  // (P1.5) 시설 행의 길드 스태프 한 줄 (s.staff 판·효과가 붙는 역할만 — Game.staffSeatLine). 찬 자리 [내보내기], 빈 자리 접수대 탭 길잡이, 0단계 회색
  function staffSeat(key) {
    const L = Game.staffSeatLine(key);
    if (!L) return null;
    if (L.kind === 'closed') return el('div', { class: 'small muted staff-seat seat-closed', text: L.text });
    if (L.kind === 'empty') return el('div', { class: 'small muted staff-seat seat-empty' }, `${L.text} — `,
      el('button', { type: 'button', class: 'linkish', onclick: () => { staffSeek = L.role; jumpTab('recruit', [`.staff-card[data-role="${L.role}"]`, '.staff-seek', '.scout-head']); } }, '접수대 보고서에서 찾기 ▸'));
    const R = STAFF_ROLES[L.role], p = Game.staffCurrent(L.role), nm = Game.staffName(L.role, p.name), gn = STAFF_GRADES[p.g];
    return el('div', { class: 'small staff-seat seat-on' },
      el('span', { class: 'grow', text: L.text }),
      el('button', { class: 'btn small staff-dismiss', title: '공짜 · 계약금은 돌려받지 못합니다',
        onclick: () => UI.confirmBox(`${FACILITIES[key].name} ${R.name} ${nm}(${gn})${josa(gn, '을', '를')} 내보낼까요? 계약금은 돌려받지 못하고, 다시 두려면 접수대 보고서에서 새로 찾아야 합니다.`,
          () => { if (Game.staffDismiss(L.role)) { UI.toast(`${R.name} ${p.name} 내보냄`); Game.emit(); } }) }, '내보내기'));
  }

  // 시설 카드 「다음:」 — 현재와 똑같은 줄은 빼고 바뀌는 줄만 (첫 줄은 늘 둠). 「(」로 시작하는 줄은 앞 줄에 딸린 것으로 묶어 비교해,
  // 머리 줄 없이 괄호 줄만 남지 않게 한다 (훈련장 「선배 지도」 + 「(1레벨 차이마다 …)」)
  function facNextDesc(f, lv) {
    const groups = (t) => t.split('\n').reduce((a, x) => { if (a.length && x.startsWith('(')) a[a.length - 1] += `\n${x}`; else a.push(x); return a; }, []);
    const cur = groups(f.desc(lv));
    return groups(f.desc(lv + 1)).filter((t, i) => !i || !cur.includes(t)).join('\n');
  }

  // D51 A1: 접수대 「현재:」 글은 시설 기본값만 적는다 — 접수원·거점 덤이 붙으면 실제 인원을 엔진 셈(Game.scoutHomeCount · scoutSendCountText)으로 한 줄 더 (화면만)
  function tavernNowLine(lv) {
    if (!Game.state.scoutRule) return null;   // 검수 뒤: 0단계도 거점 덤은 붙는다 (접수원은 0단계에 없음)
    const P = Game.scoutSendParts('home');
    if (!Game.staffFx('clerk', 'home') && !Game.staffFx('clerk', 'send') && !P.extra) return null;
    // UIB2 (Q123 #9): 실제 보내는 스카우트 수를 먼저 — 「현재: 시설만으로 …」 줄보다 위에
    return el('div', { class: 'small tavern-now', text: `지금 합계: 본거지 숙련병 스카우트 ${Game.scoutSendCountText('home')} · 주간 지원자 ${Game.scoutHomeCount()}명` });
  }

  T.facilities = (root) => {
    GuildChapters.eraPanel(root,'facilities');
    if(Game.yearTurns) {
      const n=Game.advancedCourse().length;
      const base=el('select',{'aria-label':'주문 장비'},...Object.entries(ITEM_BASES).map(([k,b])=>el('option',{value:k,text:b.name})));
      root.append(el('div',{class:'panel'},
        el('h3',{text:'고급 훈련과 주문 제작'}),
        el('div',{class:'small',text:'훈련장 4단계 · 연 1회 대기 중인 성장 가능 단원 전원에게 레벨당 필요 경험치의 35% 지급'}),
        el('button',{class:'btn small guard',disabled:!n||Game.state.gold<400?'disabled':null,onclick:()=>Game.runCourse(),
          text:Game.state.courseYear===Game.state.day?'올해 훈련 완료':'합동 훈련 '+n+'명 · 400금'}),
        el('div',{class:'small',text:'유통망 5단계 · 전설 장비를 제작해 창고에 보관합니다.'}),base,
        el('button',{class:'btn small guard',disabled:Game.state.facilities.forge<5||Game.state.gold<Game.commissionPrice()?'disabled':null,
          onclick:()=>Game.commissionItem(base.value),text:'주문 제작 · '+goldNum(Game.commissionPrice())+'금'})));
    }
    const s = Game.state, staffOn = Game.staffOn();
    const sum = staffOn ? Game.staffSummary() : null;
    root.append(el('div', { class: 'panel-head' }, el('h2', { text: '길드 시설' }), el('span', { class: 'muted small', text: sum
      ? `시설을 증축해 길드를 키우세요. 스태프 ${sum.n}/${sum.max} · 주급 합 ${goldNum(sum.wage)}` : '시설을 증축해 길드를 키우세요.' }),
      staffOn ? UI.h.tipMark(UI.h.glossTip('staff'), '스태프 설명') : null));
    // Q104: 증축하면 다음 정산에서 새로 떠날 이 (UI.h.forecastIf — Game.paydayForecast 를 금고 − 비용으로 읽기만). 없으면 아무것도 적지 않는다
    const payNow = Game.paydayForecast(undefined, s.gold);
    const buildLeave = (cost) => (s.gold < cost ? [] : UI.h.newLeavers(payNow, UI.h.forecastIf(null, s.gold - cost)));
    root.append(el('div', { class: 'list' }, Object.entries(FACILITIES).map(([key, f]) => {
      const lv = s.facilities[key], maxed = lv >= f.max, cost = Game.facilityCost(key), extraLeave = maxed ? [] : buildLeave(cost);
      return el('div', { class: 'row facility', 'data-fac': key }, el('div', { class: 'facility-icon' }, facilityIcon(key, 38)),   // Q67: data-fac — 의뢰 탭 「시설 탭에서 사무실을 증축」 링크가 찾는다
        el('div', { class: 'grow' },
          el('div', { class: 'name' }, `${f.name} `, el('span', { class: 'lv', text: `${lv}/${f.max}단계` })),
          el('div', { class: 'pips' }, Array.from({ length: f.max }, (_, i) => el('span', { class: i < lv ? 'pip on' : 'pip' }))),
          key === 'tavern' ? tavernNowLine(lv) : null,   // UIB2 (Q123 #9): 실제 합계를 시설 기본값보다 먼저
          el('div', { class: 'muted small pre-line', text: `현재: ${f.desc(lv)}` }),
          maxed ? null : el('div', { class: 'good small pre-line', text: `다음: ${facNextDesc(f, lv)}` })),
        maxed ? el('span', { class: 'tag tag-idle', text: '최대' })
          : el('button', { class: 'btn small guard', disabled: s.gold < cost ? 'disabled' : null, title: `${f.name} 증축: 금화 ${goldNum(cost)}`, onclick: () => Game.upgrade(key) }, '증축 ', icon('coin'), ` ${goldNum(cost)}`),
        extraLeave.length ? el('div', { class: 'small bad fac-leave', text: `증축하면 다음 정산에 ${extraLeave.join(' · ')}도 떠날 수 있습니다 (지금 기준)` }) : null,
        // (P1.5) 스태프 자리 줄·시장 길잡이: 행 전체 폭의 아랫줄 (좁은 글 칸에 단추를 넣지 않게)
        staffOn ? staffSeat(key) : null,
        key === Game.marketFac() && key !== 'tavern' ? el('div', { class: 'small fac-foot' },
          el('button', { type: 'button', class: 'linkish', onclick: () => { const m = document.getElementById('market'); if (m) m.scrollIntoView({ block: 'center' }); } }, `지금 계약할 수 있는 용병단 ${s.market.length}곳 — 아래에서 계약 ▾`)) : null);
    })));
    // 스카우팅 판: 외부 용병단 시장은 사무실 몫 (주인 12-07 답 3)
    if (Game.marketFac() === 'barracks') marketSection(root);
    const st = s.stats;
    root.append(el('h3', { class: 'group-title', text: '길드 기록' }),
      el('div', { class: 'row' }, `완수 ${st.completed} · 실패 ${st.failed} · 전사 ${st.fallen} · 지부 ${Object.keys(s.branches).length}곳`));
  };

  // ───────── 연대기 (M8) ─────────
  // 시대마다 공개 글. 숨은 진실은 열렸을 때만 글을 보이고, 아니면 해금 갈래만 (Game.historyView 가 글을 넘기지 않는다 — SPOILERS.md)
  T.history = (root) => {
    GuildChapters.eraPanel(root,'history');
    RunCodex.render(root, el, { tools: UI.codexTools() });
    const s = Game.state, eras = Game.historyView();
    if (Game.yearTurns && s.ledger) GuildChapters.archive(root,s.ledger);
    const all = eras.reduce((a, e) => a + e.truths.length, 0), open = eras.reduce((a, e) => a + e.truths.filter((t) => t.open).length, 0);
    root.append(el('div', { class: 'panel-head' }, el('h2', { text: '에르덴 연대기' }),
      el('span', { class: 'muted small', text: `밝혀진 이야기 ${open}/${all} — 이야기와 명소에서 숨은 기록이 열립니다.` })));
    root.append(el('div', { class: 'list history' }, eras.map((e) => el('section', { class: 'card era' },
      el('div', { class: 'era-head' }, el('b', { text: e.name }), el('span', { class: 'small muted', text: e.years })),
      el('p', { class: 'era-text', text: e.text }),
      ...e.truths.map((t) => (t.open
        ? el('p', { class: 'truth open' }, el('span', { class: 'truth-mark' }, uiIcon('scroll', 14, '', '📜'), ' '), t.text,
          t.day > 0 && s.day - t.day < 7 ? el('span', { class: 'tag tag-promo', text: '새 기록' }) : null)
        : el('p', { class: 'truth locked small muted ic-line' }, uiIcon('lock', 14, '', '🔒'), ` 아직 밝혀지지 않은 이야기가 있다 (${t.hint})`)))))));
  };

  // ───────── 일지 ─────────
  // Q69: 찾기 — 글 찾기 칸과 종류 칩 (화면에서만 거른다: 저장·일지 200줄 그대로). 거르는 동안 다시 그리지 않아 입력 칸 초점이 그대로 남고,
  // 고른 값은 이 창에서 기억해 탭을 다시 열어도 그대로 (연대기는 그대로)
  const LOG_KINDS = [['', '전체'], ['good', '좋은 소식'], ['bad', '나쁜 소식'], ['event', '사건'], ['world', '세계'], ['plain', '그 밖']];
  const logFilter = { q: '', kind: '' };
  // Q118: 일지 탭을 열 때마다 200줄을 새로 만들었다 — 같은 일지 항목(객체)·같은 날·종류·글·아이콘 그림이면 지난번 만든 줄을 다시 붙인다 (요소는 같다)
  const logLineMemo = new WeakMap();
  T.log = (root) => {
    const reports = Game.state.annualReports;
    if (reports?.length) root.append(el('details', { class: 'career-book annual-history' },
      el('summary', { text: '길드 경영 결산 · 최근 ' + reports.length + '년' }),
      ...reports.map(a => el('details', { class: 'career-book' },
        el('summary', { text: a.year + '년 · 금고 ' + signed(a.closing - a.opening) + '금 · 명성 ' + signed(a.repChange) }),
        UI.h.accountsView(a)))));
    const probe = uiIcon('war', 14), iconSig = probe ? probe.getAttribute('style') : '';   // 아틀라스가 늦게 오거나 축소 판이 바뀌면 줄을 새로 만든다
    const taken = new Set();
    const lines = Game.state.log.map((l) => {
      const text = Game.guildText(l.text), memo = logLineMemo.get(l);
      if (memo && memo.text === text && memo.day === l.day && memo.kind === l.kind && memo.iconSig === iconSig && !taken.has(memo.line)) { taken.add(memo.line); return memo.line; }
      const line = el('div', { class: `log-line ${l.kind} ic-line` },
        el('span', { class: 'log-day', text: `${l.day}일차` }), ...renderRichText(text, 14));
      line.dataset.kind = l.kind || 'plain';
      logLineMemo.set(l, { text, day: l.day, kind: l.kind, iconSig, line });
      taken.add(line);
      return line;
    });
    const count = el('span', { class: 'small muted log-count', 'aria-live': 'polite' });
    const empty = el('p', { class: 'empty log-empty', text: '찾는 기록이 없습니다.' });
    const apply = () => {
      const q = logFilter.q.trim().toLowerCase();
      let n = 0;
      lines.forEach((line) => {
        const show = (!logFilter.kind || line.dataset.kind === logFilter.kind) && (!q || line.textContent.toLowerCase().includes(q));
        line.hidden = !show;
        if (show) n++;
      });
      count.textContent = logFilter.q.trim() || logFilter.kind ? `${n}/${lines.length}줄` : `${lines.length}줄`;
      empty.hidden = n > 0 || !lines.length;
      chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.kind === logFilter.kind ? 'true' : 'false'));
    };
    const input = el('input', { type: 'search', id: 'log-search', class: 'input log-search', 'data-fkey': 'log-search', value: logFilter.q,
      placeholder: '일지에서 찾기 (이름·지명·의뢰…)', 'aria-label': '일지에서 찾기', autocomplete: 'off',
      oninput: (e) => { logFilter.q = e.target.value; apply(); } });
    const chips = LOG_KINDS.map(([k, name]) => {
      const b = el('button', { type: 'button', class: `chip log-kind ${k ? `log-kind-${k}` : ''}`, 'data-fkey': `log-kind-${k || 'all'}`, text: name,
        onclick: () => { logFilter.kind = k; apply(); } });
      b.dataset.kind = k;
      return b;
    });
    root.append(el('div', { class: 'panel-head log-head' }, el('h2', { text: '길드 일지' }), count));
    root.append(el('div', { class: 'log-filter' }, input, el('div', { class: 'log-kinds', role: 'group', 'aria-label': '일지 종류' }, chips)));
    root.append(el('div', { class: 'log' }, lines), empty);
    apply();
  };
})();
