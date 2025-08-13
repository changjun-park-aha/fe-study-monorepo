import React from "react";

export default function ServerSideRenderedPage(props: { message: string }) {
  const [count, setCount] = React.useState(0);

  return (
    <div id="root">
      <h1>Server Side Rendered Page</h1>
      <p>message:{props.message}</p>
      <button onClick={() => setCount(count + 1)} type="button">
        Click me! Count: {count}
      </button>
    </div>
  );
}
