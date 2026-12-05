import Ajv from 'ajv';
import { TypeCompiler } from '@sinclair/typebox/compiler';
import typia from 'typia';
import { createModule } from '@tupik/core';
import { fromAjv, fromTypeBox, fromTypia } from '@tupik/schema';

const item = fromAjv<Item>(new Ajv().compile(itemJsonSchema)); // «or an Ajv standalone module|ou um módulo standalone do Ajv»
const user = fromTypeBox(TypeCompiler.Compile(UserSchema));
const order = fromTypia(typia.createValidate<Order>());

export const items = createModule('/items').post('/', {
  access: 'authenticated',
  schema: { body: item },
  handler: (ctx) => ctx.status(201).json(ctx.body),
});
