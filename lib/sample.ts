export const SAMPLE = `flowchart LR
    idea([Pick the project]) --> scope[Write the scope]
    scope --> schema[Design the schema]
    scope --> wire[Wireframe screens]
    schema --> api[Build the API]
    wire --> ui[Build the UI]
    api & ui --> connect[Wire UI to API]
    connect --> test[Test end to end]
    test --> ship([Ship v1])

    class idea,scope done
    class schema active
`;
