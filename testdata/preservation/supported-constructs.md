---
title: Disposable preservation sample
version: 1
author: Foldmark tests
custom: retained source
---

# Runbook heading

A paragraph with *emphasis*, **strong**, ***both***, `inline code`, ~~removed text~~, \*literal stars\*, &copy; and &#169;.
An ordinary soft break follows this line.
A backslash hard break follows here.\
After the break, visit [the guide](https://example.com/guide), <https://example.com/help>, <writer@example.com>, https://example.com/plain and www.example.com.

Setext heading
==============

> A quoted paragraph with [a link](https://example.com/quote).
> > 10. [Numbered parent](https://example.com/parent)
>> 11. [Numbered child](https://example.com/child)
>>     1. [Numbered grandchild](https://example.com/grandchild)

- Bullet parent
  - Nested bullet with [inline link](https://example.com/list)
- [ ] Unchecked task
- [x] Checked task

1. First ordered item
2. Second ordered item

A full [reference link][runbook], a [collapsed link][], and a [shortcut link].

[runbook]: https://example.com/reference "Reference title"
[collapsed link]: https://example.com/collapsed
[shortcut link]: https://example.com/shortcut

![Inline diagram](../../assets/brand/logo.png)
![Reference diagram][diagram]

[diagram]: ../../assets/brand/logo.png

```go
fmt.Println("literal <code> & text")
```

~~~text
A second literal fence.
~~~

    Indented code line one.
    Indented code line two.

---

| Step | Status | Link |
| :--- | ---: | :---: |
| Write | 1 | [check](https://example.com/table) |
| Review | 2 | `literal` |

<div data-test="inert">Never execute document HTML.</div>

Isolation target.
