![애런 캐릭터 콘셉트](files/project-g/project-g-aaron-concept.webp)
- 캐릭터 컨셉
<table>
<colgroup>
<col width="235.33333333333334">
<col width="235.33333333333334">
</colgroup>
<tr>
<td>컬러</td>
<td>White, Blue green</td>
</tr>
<tr>
<td>성별</td>
<td>남성</td>
</tr>
<tr>
<td>무기</td>
<td>활</td>
</tr>
<tr>
<td>사거리</td>
<td>원거리</td>
</tr>
</table>
- 스탯(기획 초안)
<table>
<colgroup>
<col width="240">
<col width="445.99998474121094">
</colgroup>
<tr>
<td>스탯(Max_Level)</td>
<td>수치</td>
</tr>
<tr>
<td>HP</td>
<td>6000</td>
</tr>
<tr>
<td>ATK</td>
<td>1200</td>
</tr>
<tr>
<td>DEF</td>
<td>500</td>
</tr>
<tr>
<td>CRITICAL CHANCE</td>
<td>5%</td>
</tr>
<tr>
<td>CRITICAL DAMAGE</td>
<td>50%</td>
</tr>
</table>
- **스킬**

| 구분 | 공격 대상 | 발사 수 | 피해 계수 | 재사용 대기시간 |
| --- | --- | --- | --- | --- |
| 일반 공격 | 적 1명 | 1발 | 공격력의 100% | 기본 공격 속도 적용 |
| 멀티샷 | 가까운 적 최대 3명 | 3발 | 발당 공격력의 150% | 6초 |

**일반 공격**은 사거리 6 안의 적 한 명에게 화살을 쏩니다.

**멀티샷**은 추격 범위(12) 안에서 가까운 적부터 한 발씩 발사합니다. 대상이 3명보다 적으면 남은 화살은 가장 가까운 적에게 쏩니다.

- 스탯(구현 기준)
<table header-row="true">
<tr>
<td>스탯</td>
<td>값</td>
</tr>
<tr>
<td>HP</td>
<td>6000</td>
</tr>
<tr>
<td>ATK</td>
<td>1200</td>
</tr>
<tr>
<td>DEF</td>
<td>350</td>
</tr>
<tr>
<td>CRITICAL CHANCE</td>
<td>0% (미사용)</td>
</tr>
<tr>
<td>CRITICAL DAMAGE</td>
<td>0% (미사용)</td>
</tr>
<tr>
<td>공격속도</td>
<td>1회/초</td>
</tr>
<tr>
<td>이동속도</td>
<td>5</td>
</tr>
</table>
- 관련 파일: `Assets/10.Data/Heroes/Archer.asset`, Assets/02.Scripts/03.Stage/Player/HeroData.cs, PlayerStateMachine.cs, CombatState.cs, Assets/03.Prefabs/Archer.prefab
- 스프라이트 애니메이션 (`Assets/04.Images/Archer/`, `SpriteSheetAnimator.cs`로 재생)
- IDLE (8프레임)
![](files/project-g/project-g-aaron-2.gif)
- MOVE (8프레임)
![](files/project-g/project-g-aaron-3.gif)
- ATTACK / 전투(COMBAT) (8프레임)
![](files/project-g/project-g-aaron-4.gif)
- DIE / DEATH (8프레임)
![](files/project-g/project-g-aaron-5.gif)
- 투사체(Projectile) 스프라이트 — `arrow.png` (`Assets/04.Images/Archer/`, Single 스프라이트)
	![](files/project-g/project-g-aaron-6.png)
- 별도 스킬(멀티샷) 전용 시트는 없음 — 일반공격/스킬 모두 COMBAT 프레임 재생 + `arrow.png`(투사체 단일 스프라이트) 조합으로 연출
- 관련 파일: `Assets/02.Scripts/03.Stage/Player/SpriteSheetAnimator.cs`, `Assets/03.Prefabs/Archer.prefab`
