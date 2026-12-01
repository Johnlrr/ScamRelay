import { Icon } from './icon';
import type { ReactNode, Ref } from 'react';
import type { Schema } from './api';

type Question = Pick<NonNullable<Schema<'EvaluateResponse'>['challenge']>, 'options' | 'anti_coaching_notice_vi'>;

export function PurposeChoices({ question, description, selection }: {
  question: Question;
  description?: (notice: string) => ReactNode;
  selection?: { value: string; onChange: (value: string) => void; disabled: boolean; firstOption: Ref<HTMLInputElement> };
}) {
  return <>
    {description ? description(question.anti_coaching_notice_vi) : <p className="dialog-notice"><Icon name="warning" />{question.anti_coaching_notice_vi}</p>}
    {selection ? <fieldset className="option-list" disabled={selection.disabled}>
      <legend className="sr-only">Chọn mục đích chuyển tiền</legend>
      {question.options.map((item, index) => <label key={item.id} className="check option">
        <input ref={index === 0 ? selection.firstOption : undefined} type="radio" name="purpose"
          checked={selection.value === item.id} onChange={() => selection.onChange(item.id)} />{item.label_vi}
      </label>)}
    </fieldset> : <ol className="option-list" aria-label="Các lựa chọn trên ví">
      {question.options.map((item) => <li className="option" key={item.id}>{item.label_vi}</li>)}
    </ol>}
  </>;
}
