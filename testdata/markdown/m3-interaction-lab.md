# Foldmark interaction lab

Disposable document for a live Visual/Markdown review. Work through one case at a time. After each action, switch to Markdown and inspect the exact source, then use Undo or reopen this file before the next case. Do not save over a personal document.

## 1. Mixed styles inside a quote

In Visual, split the quoted words with Enter, then join them with Backspace. Try one, two, and three Backspaces at the start of the next line. The `>` prefix and complete `*`/`**` pairs should survive.

> *re*
> **mi**
> da

## 2. Cut and paste a mixed quote

In Visual, select the whole quoted paragraph below, cut it with Cmd+X, and paste it on the empty line under “Paste target”. Inspect the Markdown after both actions. The pasted paragraph should still begin with `>` and keep italic and bold.

> Before *italic* and **bold** after.

Paste target:


## 3. Link beside mixed formatting

In Visual, move the cursor before and after “guide”, use Backspace once, and try cutting and pasting the whole quoted line. Check the link destination and the `>` prefix in Markdown. Restore with Undo between attempts.

> *Before* [guide](https://example.com) **after**.

## 4. Code block command on formatted text

In Visual, select only the quoted line below and press the Code block `{ }` control. Record what Foldmark does. Expected future behavior: explain why this selection cannot become a code block and leave the quote and italic unchanged.

> *remi*da

## 5. Text immediately after code

In Visual, put the cursor at the start of “Normal text” and press Backspace twice. The closing fence must remain intact. Then put the cursor at the end of the code panel and type two letters; they should start a normal paragraph below the fence, never attach to the three backticks.

```go
first()
```

Normal text below code.

## 6. Neighboring code blocks

In Visual, try typing, pasting, Enter, Backspace, and Delete on the blank separator between the two panels. Neither fence should change. In Markdown mode, the separator remains ordinary editable source.

```go
first()
```

```python
second()
```
