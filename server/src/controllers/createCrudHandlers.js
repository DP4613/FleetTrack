import { asyncHandler } from "../middleware/asyncHandler.js";

export function createCrudHandlers(
  Model,
  {
    searchableFields = [],
    filterFields = {},
    populate = [],
    beforeDelete,
    createRecord,
    updateRecord
  } = {}
) {
  return {
    list: asyncHandler(async (req, res) => {
      const { page, limit, search, filters } = req.validatedQuery;
      const query = Object.fromEntries(
        Object.entries(filters).map(([key, value]) => [filterFields[key], value])
      );
      if (search) {
        const safeSearch = escapeRegex(search);
        query.$or = searchableFields.map((field) => ({
          [field]: { $regex: safeSearch, $options: "i" }
        }));
      }

      const listQuery = Model.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
      if (populate.length) {
        listQuery.populate(populate);
      }

      const [data, total] = await Promise.all([
        listQuery.lean(),
        Model.countDocuments(query)
      ]);

      res.json({
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      });
    }),

    get: asyncHandler(async (req, res) => {
      const getQuery = Model.findById(req.params.id);
      if (populate.length) {
        getQuery.populate(populate);
      }
      const data = await getQuery.lean();
      if (!data) {
        return res.status(404).json({ error: { message: "Record not found." } });
      }
      res.json({ data });
    }),

    create: asyncHandler(async (req, res) => {
      let data = createRecord
        ? await createRecord(req.validatedBody)
        : await Model.create(req.validatedBody);
      if (populate.length && typeof data.populate === "function") {
        data = await data.populate(populate);
      }
      res.status(201).json({ data });
    }),

    update: asyncHandler(async (req, res) => {
      let data;
      if (updateRecord) {
        data = await updateRecord(req.params.id, req.validatedBody);
      } else {
        const updateQuery = Model.findByIdAndUpdate(req.params.id, req.validatedBody, {
          new: true,
          runValidators: true
        });
        if (populate.length) {
          updateQuery.populate(populate);
        }
        data = await updateQuery.lean();
      }
      if (!data) {
        return res.status(404).json({ error: { message: "Record not found." } });
      }
      if (populate.length && typeof data.populate === "function") {
        data = await data.populate(populate);
      }
      res.json({ data });
    }),

    remove: asyncHandler(async (req, res) => {
      if (beforeDelete) {
        await beforeDelete(req.params.id);
      }
      const data = await Model.findByIdAndDelete(req.params.id);
      if (!data) {
        return res.status(404).json({ error: { message: "Record not found." } });
      }
      res.status(204).end();
    })
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
