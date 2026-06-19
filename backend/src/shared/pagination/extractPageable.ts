import type { Request } from 'express';
import { ValidationError } from '../errors/commonErrors';
import { Pageable } from './pageable';
import { PageableSchema } from './pagination.schema';

export function extractPageable(
  request: Request,
  allowedSortFields?: readonly string[],
): Pageable {
  const result = PageableSchema.safeParse(request.query);

  if (!result.success) {
    const fields = [
      ...new Set(result.error.issues.map((issue) => String(issue.path[0]))),
    ];

    throw new ValidationError(
      result.error.flatten(),
      `Invalid pagination fields: ${fields.join(', ')}`,
    );
  }

  const pageable = Pageable.from(
    result.data.page,
    result.data.limit,
    result.data.sort,
  );

  validateSortFields(pageable, allowedSortFields);

  return pageable;
}

function validateSortFields(
  pageable: Pageable,
  allowedSortFields?: readonly string[],
): void {
  if (!allowedSortFields || allowedSortFields.length === 0) {
    return;
  }

  const invalidOrder = pageable.sort.orders.find(
    ({ property }) => !allowedSortFields.includes(String(property)),
  );

  if (!invalidOrder) {
    return;
  }

  throw new ValidationError(
    {
      sort: [
        `Sorting by field '${String(invalidOrder.property)}' is not allowed. Allowed fields: ${allowedSortFields.join(', ')}`,
      ],
    },
    'Invalid pagination fields: sort',
  );
}
