import type { ProgramBlock } from "@/lib/cruises/program";

/* Текст остановки. Внутри дня (он сам раскрывается) вложенных раскрывашек нет: описание показываем целиком,
   подпись с двоеточием («Что здесь интересного:») выделяем, вложенные блоки идут с подзаголовком. */
export default function PortProgram({ blocks }: { blocks: ProgramBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "details":
            return (
              <div className="cp-visit__sub" key={index}>
                <h4>{block.title}</h4>
                <PortProgram blocks={block.blocks} />
              </div>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return <List className="cp-visit__list" key={index}>{block.items.map((text, item) => <li key={item}>{text}</li>)}</List>;
          }
          case "address":
            return <p className="cp-visit__address" key={index}>{block.text}</p>;
          case "heading":
            return <h4 key={index}>{block.text}</h4>;
          default:
            return <p className={block.text.endsWith(":") ? "cp-visit__lead" : undefined} key={index}>{block.text}</p>;
        }
      })}
    </>
  );
}
