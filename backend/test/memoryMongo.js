function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
      return Object.entries(expected).every(([operator, value]) => {
        if (operator === '$gte') return actual >= value;
        if (operator === '$gt') return actual > value;
        if (operator === '$lte') return actual <= value;
        if (operator === '$lt') return actual < value;
        return false;
      });
    }
    return actual === expected;
  });
}

function project(document, projection) {
  if (!projection) return structuredClone(document);
  const included = Object.entries(projection)
    .filter(([, include]) => include === 1)
    .map(([key]) => key);
  if (included.length) {
    return Object.fromEntries(included
      .filter((key) => key in document)
      .map((key) => [key, document[key]]));
  }
  const result = structuredClone(document);
  for (const [key, exclude] of Object.entries(projection)) {
    if (exclude === 0) delete result[key];
  }
  return result;
}

class MemoryCursor {
  constructor(documents) {
    this.documents = documents;
    this.sortFields = [];
    this.maxDocuments = Infinity;
    this.projection = null;
  }

  sort(fields) {
    this.sortFields = Object.entries(fields);
    return this;
  }

  limit(count) {
    this.maxDocuments = count;
    return this;
  }

  project(projection) {
    this.projection = projection;
    return this;
  }

  async toArray() {
    const sorted = [...this.documents].sort((first, second) => {
      for (const [field, direction] of this.sortFields) {
        if (first[field] === second[field]) continue;
        return (first[field] < second[field] ? -1 : 1) * direction;
      }
      return 0;
    });
    return sorted.slice(0, this.maxDocuments).map((document) => project(document, this.projection));
  }
}

class MemoryCollection {
  constructor(name) {
    this.name = name;
    this.documents = [];
  }

  ensureUnique(document) {
    const uniqueFields = {
      users: [['id'], ['email']],
      guides: [['user_id']],
      payments: [['id'], ['txn_ref']],
      guide_earnings: [['id'], ['payment_id']],
      reviews: [['id'], ['booking_id', 'reviewer_id']],
      bookings: [['id']],
    }[this.name] || [];
    for (const fields of uniqueFields) {
      if (this.documents.some((existing) => (
        fields.every((field) => existing[field] === document[field])
      ))) {
        const error = new Error('Duplicate key');
        error.code = 11000;
        throw error;
      }
    }
  }

  async findOne(filter, options = {}) {
    const document = this.documents.find((item) => matches(item, filter));
    return document ? project(document, options.projection) : null;
  }

  find(filter = {}) {
    return new MemoryCursor(this.documents.filter((item) => matches(item, filter)));
  }

  async insertOne(document) {
    this.ensureUnique(document);
    this.documents.push(structuredClone(document));
    return { acknowledged: true, insertedId: document.id };
  }

  async insertMany(documents) {
    for (const document of documents) await this.insertOne(document);
    return { acknowledged: true, insertedCount: documents.length };
  }

  async updateOne(filter, update, options = {}) {
    let document = this.documents.find((item) => matches(item, filter));
    const upserted = !document && options.upsert;
    if (!document && !upserted) return { matchedCount: 0, modifiedCount: 0 };
    if (!document) {
      const equalityFilter = Object.fromEntries(
        Object.entries(filter).filter(([, value]) => !value || typeof value !== 'object')
      );
      document = { ...equalityFilter, ...(update.$setOnInsert || {}), ...(update.$set || {}) };
      this.ensureUnique(document);
      this.documents.push(document);
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    }
    Object.assign(document, update.$set || {});
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async deleteMany(filter) {
    const before = this.documents.length;
    this.documents = this.documents.filter((item) => !matches(item, filter));
    return { deletedCount: before - this.documents.length };
  }

  async deleteOne(filter) {
    const index = this.documents.findIndex((item) => matches(item, filter));
    if (index < 0) return { deletedCount: 0 };
    this.documents.splice(index, 1);
    return { deletedCount: 1 };
  }

  async bulkWrite(operations) {
    for (const { updateOne } of operations) {
      await this.updateOne(updateOne.filter, updateOne.update, { upsert: updateOne.upsert });
    }
    return { acknowledged: true };
  }

  async countDocuments(filter = {}) {
    return this.documents.filter((item) => matches(item, filter)).length;
  }
}

export function createMemoryMongo() {
  const collections = new Map();
  return {
    collection(name) {
      if (!collections.has(name)) collections.set(name, new MemoryCollection(name));
      return collections.get(name);
    },
    async command() {
      return { ok: 1 };
    },
  };
}

export const memoryMongoClient = {
  startSession() {
    return {
      async withTransaction(operation) {
        await operation();
      },
      async endSession() {},
    };
  },
};
