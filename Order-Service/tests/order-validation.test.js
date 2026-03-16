import test from "node:test";
import assert from "node:assert/strict";
import { validateOrderItem } from "../order-validation.js";

test("validateOrderItem accepts a valid payload", () => {
    assert.doesNotThrow(() => {
        validateOrderItem({
            item: "Pizza Margherita",
            type: "dish",
            quantity: 2,
            price: 9.5
        });
    });
});

test("validateOrderItem accepts payload without price when price is optional", () => {
    assert.doesNotThrow(() => {
        validateOrderItem(
            {
                item: "Pizza Margherita",
                type: "dish",
                quantity: 1
            },
            { requirePrice: false }
        );
    });
});

test("validateOrderItem rejects payload missing item/type", () => {
    assert.throws(
        () => validateOrderItem({ quantity: 1, price: 3 }),
        /Item payload must include 'item' and 'type'\./
    );
});

test("validateOrderItem rejects non-positive quantity", () => {
    assert.throws(
        () => validateOrderItem({ item: "Cola", type: "drink", quantity: 0, price: 2.5 }),
        /Quantity must be a positive number\./
    );
});

test("validateOrderItem rejects negative price", () => {
    assert.throws(
        () => validateOrderItem({ item: "Water", type: "drink", quantity: 1, price: -1 }),
        /Price must be a non-negative number\./
    );
});

test("validateOrderItem rejects payload without price when price is required", () => {
    assert.throws(
        () => validateOrderItem({ item: "Water", type: "drink", quantity: 1 }, { requirePrice: true }),
        /Price must be a non-negative number\./
    );
});