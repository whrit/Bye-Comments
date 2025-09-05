// This is a single line comment
console.log("Hello world"); // Another comment

/*
 * This is a multi-line comment
 * with multiple lines
 */
function testFunction() {
    // Function comment
    const message = "This string has // fake comments /* and */ more";
    
    /**
     * JSDoc comment that should be preserved
     * @param {string} input - Input parameter
     * @returns {string} - Output result
     */
    function innerFunction(input) {
        return `Template literal with /* comment-like */ content: ${input}`;
    }
    
    return innerFunction(message);
}

/* Another multi-line comment */
export { testFunction };