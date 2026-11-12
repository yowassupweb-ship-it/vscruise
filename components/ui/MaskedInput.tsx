"use client";

import type { ComponentProps } from "react";

/* Поле с маской: введённое форматируется на лету (format), а оставшаяся
   часть шаблона (mask) видна серым справа от набранного — после «+7 (90»
   дальше светится «0) 000-00-00». Шаблон и набранный текст рисует
   прозрачный для мыши слой поверх поля, сам input при этом остаётся
   настоящим: курсор, выделение, автозаполнение и отправка формы работают
   как у обычного. Вид поля задаёт вызывающий через className — так же,
   как у обычного input (.inp, .cbm__field input). Стили — masked-input.css. */

type Props = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  mask: string;
  format: (raw: string) => string;
  value: string;
  onValueChange: (value: string) => void;
  type?: "text" | "tel";
};

export default function MaskedInput({ mask, format, value, onValueChange, className, type = "text", ...rest }: Props) {
  return (
    <span className="masked">
      <input
        {...rest}
        className={`masked__input${className ? ` ${className}` : ""}`}
        type={type}
        value={value}
        onChange={(e) => onValueChange(format(e.target.value))}
      />
      <span className="masked__ghost" aria-hidden="true">
        <span className="masked__typed">{value}</span>
        <span className="masked__hint">{mask.slice(value.length)}</span>
      </span>
    </span>
  );
}
