# Preview integration fixture

```wireframe
Wireframe mobile
  Button "First alias"
```

```wiremark
Wireframe w=800 h=600
  Box 760 480
  Box 760 60 solid
    Typography "Right edge"

Wireframe w=900 h=700
  Button "Second frame"
```

```wireframe
Wireframe
  NotAComponent
```

After the invalid fence

```wireframe
Wireframe background=#missing
  Icon DoesNotExist
```

```wiremark
Wireframe mobile
  Button "Still renders"
```

```js
const untouched = 42;
```

After all fences.
