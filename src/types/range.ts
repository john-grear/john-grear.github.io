export type IntRange<
  Start extends number,
  End extends number,
  Arr extends unknown[] = [],
  Acc extends number = never,
> = Arr['length'] extends End
  ? Acc | Start | End
  : IntRange<Start, End, [...Arr, 1], Arr[Start] extends undefined ? Acc : Acc | Arr['length']>;
