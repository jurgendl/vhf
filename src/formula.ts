/**
 * Calculates a math formula such as "4*5/6": numbers (with a decimal point), + - * /, parentheses and a leading
 * minus or plus; spaces between them are ignored. It is a small parser instead of `eval`, so a formula in the data file
 * can't run code. `undefined` when `formula` isn't valid or doesn't give a finite number (e.g. a division by zero).
 */
export function evaluateFormula(formula: string): number | undefined {
	const number = /\d+(?:\.\d*)?|\.\d+/y
	let position = 0

	/** The next character after any spaces (which it skips), `undefined` at the end. */
	function next(): string | undefined {
		while (position < formula.length && /\s/.test(formula[position])) position++
		return formula[position]
	}

	// expression = term (("+" | "-") term)*  with * and / binding tighter than + and -
	function expression(): number {
		let value = term()
		while (next() === '+' || next() === '-') {
			const operator = formula[position++]
			const right = term()
			value = operator === '+' ? value + right : value - right
		}
		return value
	}

	// term = factor (("*" | "/") factor)*
	function term(): number {
		let value = factor()
		while (next() === '*' || next() === '/') {
			const operator = formula[position++]
			const right = factor()
			value = operator === '*' ? value * right : value / right
		}
		return value
	}

	// factor = number | "(" expression ")" | ("+" | "-") factor
	function factor(): number {
		const char = next()
		if (char === '+' || char === '-') {
			position++
			const value = factor()
			return char === '-' ? -value : value
		}
		if (char === '(') {
			position++
			const value = expression()
			if (next() !== ')') throw new SyntaxError(`Missing ")" in "${formula}"`)
			position++
			return value
		}
		number.lastIndex = position
		const match = number.exec(formula)
		if (!match) throw new SyntaxError(`Number expected at position ${position} of "${formula}"`)
		position += match[0].length
		return Number(match[0])
	}

	try {
		const value = expression()
		return next() === undefined && Number.isFinite(value) ? value : undefined
	} catch {
		return undefined
	}
}
