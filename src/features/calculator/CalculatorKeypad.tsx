import styles from "./CalculatorPage.module.css";

type Props = {
  onInsert: (token: string) => void;
  onBackspace: () => void;
  onClear: () => void;
};

/** Visual row of keypad buttons (Desmos-style grid). */
export function CalculatorKeypad({ onInsert, onBackspace, onClear }: Props) {
  return (
    <div className={styles.keypad}>
      <div className={styles.keypadSectionLabel}>Functions</div>
      <div className={styles.keypadRow}>
        <Key label="sin" onPress={() => onInsert("sin(")} />
        <Key label="cos" onPress={() => onInsert("cos(")} />
        <Key label="tan" onPress={() => onInsert("tan(")} />
        <Key label="√" ariaLabel="sqrt" onPress={() => onInsert("sqrt(")} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="ln" ariaLabel="natural log" onPress={() => onInsert("log(")} />
        <Key label="log" ariaLabel="log base 10" onPress={() => onInsert("log10(")} />
        <Key label="exp" onPress={() => onInsert("exp(")} />
        <Key label="|·|" ariaLabel="abs" onPress={() => onInsert("abs(")} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="π" ariaLabel="pi" className={styles.keyFn} onPress={() => onInsert("pi")} />
        <Key label="e" className={styles.keyFn} onPress={() => onInsert("e")} />
        <Key label="x" className={styles.keyVar} onPress={() => onInsert("x")} />
        <Key label="," onPress={() => onInsert(",")} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="a" className={styles.keyVar} onPress={() => onInsert("a")} />
        <Key label="b" className={styles.keyVar} onPress={() => onInsert("b")} />
        <Key label="c" className={styles.keyVar} onPress={() => onInsert("c")} />
        <Key label="^" onPress={() => onInsert("^")} />
      </div>

      <div className={styles.keypadSectionLabel}>Calculus</div>
      <div className={`${styles.keypadRow} ${styles.keypadRowCalc}`}>
        <Key
          label="∫"
          ariaLabel="Definite integral integral(expr, a, b)"
          className={styles.keyCalcWide}
          onPress={() => onInsert("integral(x, 0, 1)")}
        />
        <Key
          label="d/dx"
          ariaLabel="Derivative at a point deriv(expr, x0)"
          className={styles.keyCalcWide}
          onPress={() => onInsert("deriv(x^2, 1)")}
        />
      </div>

      <div className={styles.keypadSectionLabel}>Numbers</div>
      <div className={styles.keypadRow}>
        <Key label="(" onPress={() => onInsert("(")} />
        <Key label=")" onPress={() => onInsert(")")} />
        <Key label="⌫" ariaLabel="Backspace" className={styles.keyWide} onPress={onBackspace} />
        <Key label="AC" ariaLabel="Clear all" className={styles.keyDanger} onPress={onClear} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="7" className={styles.keyNum} onPress={() => onInsert("7")} />
        <Key label="8" className={styles.keyNum} onPress={() => onInsert("8")} />
        <Key label="9" className={styles.keyNum} onPress={() => onInsert("9")} />
        <Key label="÷" ariaLabel="divide" onPress={() => onInsert("/")} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="4" className={styles.keyNum} onPress={() => onInsert("4")} />
        <Key label="5" className={styles.keyNum} onPress={() => onInsert("5")} />
        <Key label="6" className={styles.keyNum} onPress={() => onInsert("6")} />
        <Key label="×" ariaLabel="times" onPress={() => onInsert("*")} />
      </div>
      <div className={styles.keypadRow}>
        <Key label="1" className={styles.keyNum} onPress={() => onInsert("1")} />
        <Key label="2" className={styles.keyNum} onPress={() => onInsert("2")} />
        <Key label="3" className={styles.keyNum} onPress={() => onInsert("3")} />
        <Key label="−" ariaLabel="minus" onPress={() => onInsert("-")} />
      </div>
      <div className={`${styles.keypadRow} ${styles.keypadRowBottom}`}>
        <Key label="0" className={styles.keyNum} onPress={() => onInsert("0")} />
        <Key label="." className={styles.keyNum} onPress={() => onInsert(".")} />
        <Key label="+" onPress={() => onInsert("+")} />
      </div>
    </div>
  );
}

function Key({
  label,
  ariaLabel,
  className,
  onPress,
}: {
  label: string;
  ariaLabel?: string;
  className?: string;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.key} ${className ?? ""}`.trim()}
      aria-label={ariaLabel ?? label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
    >
      {label}
    </button>
  );
}
