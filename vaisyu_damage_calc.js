"use strict";

window.addEventListener("DOMContentLoaded", () => {
	const e = Object.freeze((() => {
		const elems = {};
		document.querySelectorAll("[id]").forEach((elem) => elems[elem.id] = elem);
		return elems;
	})());

	// pile 枚中 cx 枚がCXのとき、配置の総数を求める (pile C cx)
	const getAllPutternNum = (pile, cx) => {
		let dividend = 1, divider = 1;
		if (pile < cx) return 0;
		for (let i = 0; i < cx; i++) {
			dividend *= pile - i;
			divider *= i + 1;
		}
		return dividend / divider;
	};

	// pile 枚中 cx 枚がCXで、
	// ダメージの点数が points、キャンセルするかが cancels のときのパターン数を求める
	// points と cancels は同じ要素数の配列を指定する
	const getDamagePutternNum = (pile, cx, points, cancels) => {
		const memo = new Map();
		const calc = (pile_left, pile_cx_left, cur_point_pos, cur_point) => {
			// このダメージを最後まで処理した場合、次のダメージ (あれば) に行く
			if (cur_point_pos < points.length && cur_point >= points[cur_point_pos]) {
				cur_point_pos++;
				cur_point = 0;
			}
			if (pile_left <= 0) {
				// 山札の最後まで考慮した
				if (pile_cx_left > 0) return 0; // 未配置のCXが残っている
				if (cur_point_pos < points.length) return 0; // ダメージ処理が未完了
				return 1;
			}
			const key = [pile_left, pile_cx_left, cur_point_pos, cur_point].join("|");
			if (memo.has(key)) return memo.get(key);
			let ans = 0;
			if (cur_point_pos >= points.length) {
				// ダメージ処理が完了しているので、あとの配置は自由
				// CX以外
				ans += calc(pile_left - 1, pile_cx_left, cur_point_pos, cur_point);
				// CX
				if (pile_cx_left > 0) {
					ans += calc(pile_left - 1, pile_cx_left - 1, cur_point_pos, cur_point);
				}
			} else {
				// 条件に沿ってダメージ処理を進める
				// CX以外 (キャンセルしない)
				if (!cancels[cur_point_pos] || cur_point + 1 < points[cur_point_pos]) {
					ans += calc(pile_left - 1, pile_cx_left, cur_point_pos, cur_point + 1);
				}
				// CX (キャンセルする)
				if (pile_cx_left > 0 && cancels[cur_point_pos]) {
					ans += calc(pile_left - 1, pile_cx_left - 1, cur_point_pos + 1, 0);
				}
			}
			memo.set(key, ans);
			return ans;
		};
		return calc(pile, cx, 0, 0);
	};

	let points_result = null;
	let putterns_result = null;

	// num_putterns * 100 / num_all_putterns を、小数第5位を四捨五入して文字列で表す
	const probToPercentageString = (num_putterns, num_all_putterns) => {
		const prob = Math.floor(num_putterns * 10000000 / num_all_putterns);
		const prob_rounded = Math.floor((prob + 5) / 10);
		const prob_str = String(prob_rounded).padStart(5, "0");
		const prob_final = prob_str.substring(0, prob_str.length - 4) + "." + prob_str.substring(prob_str.length - 4);
		return prob_final;
	};

	const renderPointsResult = () => {
		if (points_result === null) {
			e.point_result.value = "合計ダメージごとの確率";
			return;
		}
		const counts = points_result.map((e) => e.count);
		// 総パターン数 (確率用、累積和計算前)
		const count_sum = counts.reduce((acc, cur) => acc + cur);
		// 設定に応じ、累積和を計算する
		if (e.point_kind.value === "or_upper") {
			// 指定の点数以上の確率 → 上から累積和
			for (let i = counts.length - (points_result[counts.length - 1].point === null ? 3 : 2); i >= 0; i--) {
				counts[i] += counts[i + 1];
			}
		} else if (e.point_kind.value === "or_lower") {
			// 指定の点数以下の確率 → 下から累積和
			for (let i = 1; i < counts.length; i++) {
				if (points_result[i].point !== null) counts[i] += counts[i - 1];
			}
		}
		// 最大パターン数 (グラフ用、累積和計算後)
		const count_max = counts.reduce((acc, cur) => Math.max(acc, cur));
		let result = "点数 確率\n";
		for (let i = 0; i < points_result.length; i++) {
			if (points_result[i].point === null) {
				result += "不足";
			} else {
				result += String(points_result[i].point).padStart(2, " ") + "点";
			}
			result += probToPercentageString(counts[i], count_sum).padStart(9, " ") + "% ";
			const graph_elems = Math.round(counts[i] * 24 / count_max);
			result += "*".repeat(graph_elems) + "\n";
		}
		e.point_result.value = result;
	};

	const renderPutternsResult = () => {
		if (putterns_result === null) {
			e.puttern_result.value = "ダメージパターンごとの確率";
			return;
		}
		// パターン数の合計 (確率計算用)
		const count_sum = putterns_result.reduce((acc, cur) => acc + cur.count, 0);
		// パターンの長さの最大 (「枚数不足」は4として扱い、「パターン」の長さの4を初期値とする)
		const puttern_length_max = putterns_result.reduce((acc, cur) => Math.max(acc, cur.cancels?.length ?? 4), 4);
		let result = "パターン" + "  ".repeat(puttern_length_max - 4) + "  確率\n";
		for (let i = 0; i < putterns_result.length; i++) {
			if (putterns_result[i].cancels === null) {
				result += "枚数不足" + "  ".repeat(puttern_length_max - 4);
			} else {
				result += putterns_result[i].cancels.map((e) => e ? "×" : "○").join("");
				result += "  ".repeat(puttern_length_max - putterns_result[i].cancels.length);
			}
			result += probToPercentageString(putterns_result[i].count, count_sum).padStart(10, " ") + "%\n";
		}
		e.puttern_result.value = result;
	};

	renderPointsResult();
	renderPutternsResult();
	e.point_kind.addEventListener("change", () => {
		renderPointsResult();
	});

	e.calc_button.addEventListener("click", () => {
		const pile = parseInt(e.pile.value, 10);
		const pile_cx = parseInt(e.pile_cx.value, 10);
		if (
			isNaN(pile) || isNaN(pile_cx) ||
			pile < 0 || 50 < pile ||
			pile_cx < 0 || 8 < pile_cx || pile < pile_cx
		) {
			alert("相手の山札の設定がおかしいよ。");
			return;
		}
		const points = [];
		for (let i = 1; i <= 12; i++) {
			const d = e["damage_" + i].value;
			if (d === "") continue;
			const dNum = parseInt(d, 10);
			if(isNaN(dNum) || dNum < 0 || 50 < dNum) {
				alert("ダメージの与え方がおかしいよ。");
				return;
			}
			if (dNum > 0) points.push(dNum);
		}
		const all_putterns = getAllPutternNum(pile, pile_cx);
		if (points.length === 0) {
			// 全くダメージを与えない
			points_result = [
				{
					point: 0,
					count: all_putterns,
				},
			];
			putterns_result = [
				{
					cancels: [],
					count: all_putterns,
				},
			];
			renderPointsResult();
			renderPutternsResult();
			return;
		}
		const points_sum = points.reduce((acc, cur) => acc + cur);
		const points_count = Array(points_sum + 1).fill(0);
		const new_putterns_result = [];
		let over_count = all_putterns;
		for (let puttern = 0; puttern < (1 << points.length); puttern++) {
			const cancels = [];
			let puttern_point = 0; // このパターンの合計ダメージ
			for (let i = 0; i < points.length; i++) {
				// パターンの最後から変化させる
				// ビット0：キャンセルしない (false)、ビット1：キャンセルする (true)
				const cancel_this = ((puttern >> (points.length - 1 - i)) & 1) !== 0;
				cancels.push(cancel_this);
				if (!cancel_this) puttern_point += points[i];
			}
			const count = getDamagePutternNum(pile, pile_cx, points, cancels);
			over_count -= count;
			points_count[puttern_point] += count;
			if (count > 0) {
				new_putterns_result.push({
					cancels,
					count,
				});
			}
		}
		// ダメージパターンごとのパターン数の合計が全パターン数を超える or
		// ダメージの合計が山札の枚数以下なのにパターン数の合計が全パターン数に足りない
		// → おかしい！
		if (over_count < 0 || (over_count !== 0 && points_sum <= pile)) {
			alert(
				"計算エラー！\n以下の情報を添えてバグ報告をお願いします。\n" +
				`pile = ${pile}\npile_cx = ${pile_cx}\npoints = [${points.join(", ")}]`
			);
			return;
		}
		// 最終結果を表示させる
		const new_points_result = [];
		for (let i = 0; i <= points_sum; i++) {
			if (points_count[i] > 0) {
				new_points_result.push({
					point: i,
					count: points_count[i],
				});
			}
		}
		if (over_count > 0) {
			new_points_result.push({
				point: null,
				count: over_count,
			});
			new_putterns_result.push({
				cancels: null,
				count: over_count,
			});
		}
		points_result = new_points_result;
		putterns_result = new_putterns_result;
		renderPointsResult();
		renderPutternsResult();
	});
});
