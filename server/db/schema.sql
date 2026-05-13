-- AI-Powered Adaptive Learning Engine
-- Database Schema v1.0

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  user_id       UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255)  UNIQUE NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  name          VARCHAR(255),
  created_at    TIMESTAMP     DEFAULT NOW()
);

-- ============================================================
-- SUBJECTS  (populated via seed below)
-- ============================================================
CREATE TABLE IF NOT EXISTS subjects (
  subject_id  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100)  UNIQUE NOT NULL,
  description TEXT,
  is_active   BOOLEAN       DEFAULT TRUE
);

-- ============================================================
-- SESSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  session_id            UUID      PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID      NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  subject               VARCHAR(100) NOT NULL,
  current_level         INT       DEFAULT 1 CHECK (current_level BETWEEN 1 AND 3),
  consecutive_correct   INT       DEFAULT 0,
  consecutive_wrong     INT       DEFAULT 0,
  is_complete           BOOLEAN   DEFAULT FALSE,
  started_at            TIMESTAMP DEFAULT NOW(),
  completed_at          TIMESTAMP
);

-- ============================================================
-- QUESTION ATTEMPTS
-- ============================================================
CREATE TABLE IF NOT EXISTS question_attempts (
  attempt_id        UUID      PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id        UUID      NOT NULL REFERENCES sessions(session_id) ON DELETE CASCADE,
  question_text     TEXT      NOT NULL,
  option_a          TEXT,
  option_b          TEXT,
  option_c          TEXT,
  option_d          TEXT,
  correct_option    CHAR(1)   NOT NULL,
  chosen_option     CHAR(1),
  difficulty_level  INT       NOT NULL CHECK (difficulty_level BETWEEN 1 AND 3),
  is_correct        BOOLEAN,
  time_taken_ms     INT,
  is_hesitant       BOOLEAN   DEFAULT FALSE,
  explanation       TEXT,
  attempted_at      TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- QUESTION BANK (fallback, curated)
-- ============================================================
CREATE TABLE IF NOT EXISTS question_bank (
  question_id       UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  subject           VARCHAR(100) NOT NULL,
  difficulty_level  INT     NOT NULL CHECK (difficulty_level BETWEEN 1 AND 3),
  question_text     TEXT    NOT NULL,
  option_a          TEXT    NOT NULL,
  option_b          TEXT    NOT NULL,
  option_c          TEXT    NOT NULL,
  option_d          TEXT    NOT NULL,
  correct_option    CHAR(1) NOT NULL,
  explanation       TEXT,
  created_at        TIMESTAMP DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_session ON question_attempts(session_id);
CREATE INDEX IF NOT EXISTS idx_bank_subject_level ON question_bank(subject, difficulty_level);

-- ============================================================
-- SEED: Subjects
-- ============================================================
INSERT INTO subjects (name, description) VALUES
  ('Python', 'Python programming fundamentals and advanced concepts'),
  ('DSA', 'Data Structures and Algorithms'),
  ('DBMS', 'Database Management Systems')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- SEED: Python Question Bank
-- ============================================================
-- Level 1 (Beginner)
INSERT INTO question_bank (subject, difficulty_level, question_text, option_a, option_b, option_c, option_d, correct_option, explanation) VALUES
('Python', 1, 'Which keyword is used to define a function in Python?', 'func', 'def', 'function', 'define', 'B', 'In Python, the "def" keyword is used to define a function.'),
('Python', 1, 'What is the output of print(2 ** 3)?', '6', '8', '9', '5', 'B', '** is the exponentiation operator in Python. 2**3 = 8.'),
('Python', 1, 'Which data type is immutable in Python?', 'List', 'Dictionary', 'Tuple', 'Set', 'C', 'Tuples are immutable; they cannot be changed after creation.'),
('Python', 1, 'How do you start a comment in Python?', '//', '/*', '#', '--', 'C', 'Python uses # for single-line comments.'),
('Python', 1, 'What does len([1,2,3]) return?', '2', '3', '4', '0', 'B', 'len() returns the number of elements. The list has 3 elements.'),

-- Level 2 (Intermediate)
('Python', 2, 'What is a list comprehension equivalent to [x*2 for x in range(3)]?', '[0,2,4]', '[1,2,3]', '[0,1,2]', '[2,4,6]', 'A', 'range(3) is [0,1,2]. Multiplied by 2: [0,2,4].'),
('Python', 2, 'What does the *args syntax allow in a function?', 'Keyword arguments', 'Variable positional arguments', 'Default arguments', 'Type annotations', 'B', '*args collects extra positional arguments into a tuple.'),
('Python', 2, 'What will dict.get("key", "default") return if "key" is absent?', 'None', 'KeyError', '"default"', 'An empty string', 'C', 'dict.get() returns the second argument as a default if the key is not found.'),
('Python', 2, 'What is the time complexity of appending to a Python list?', 'O(n)', 'O(log n)', 'O(1) amortised', 'O(n²)', 'C', 'List append is amortised O(1) due to dynamic array resizing.'),
('Python', 2, 'Which decorator makes a method belong to the class, not instances?', '@staticmethod', '@property', '@classmethod', '@abstractmethod', 'C', '@classmethod receives the class (cls) as its first argument.'),

-- Level 3 (Advanced)
('Python', 3, 'What is the GIL in CPython?', 'A memory allocator', 'A lock preventing multiple native threads from executing simultaneously', 'A garbage collector', 'A bytecode interpreter', 'B', 'The Global Interpreter Lock (GIL) ensures only one thread executes Python bytecode at a time.'),
('Python', 3, 'What does __slots__ do in a Python class?', 'Adds properties', 'Prevents attribute creation, reducing memory', 'Creates class methods', 'Enables multiple inheritance', 'B', '__slots__ restricts dynamic attribute creation and reduces memory usage per instance.'),
('Python', 3, 'What is the output of next(iter([]))?', '[]', 'None', 'StopIteration', '0', 'C', 'Calling next() on an empty iterator raises StopIteration.'),

-- DSA Level 1
('DSA', 1, 'What is the time complexity of binary search?', 'O(n)', 'O(n²)', 'O(log n)', 'O(1)', 'C', 'Binary search halves the search space each iteration → O(log n).'),
('DSA', 1, 'Which data structure uses LIFO order?', 'Queue', 'Stack', 'Array', 'Linked List', 'B', 'A Stack follows Last-In First-Out (LIFO) order.'),
('DSA', 1, 'What is a linked list?', 'A list in Python', 'A collection of nodes connected by pointers', 'A fixed-size array', 'A hash table', 'B', 'A linked list is a sequence of nodes where each node points to the next.'),
('DSA', 1, 'What is the worst-case time complexity of bubble sort?', 'O(n)', 'O(log n)', 'O(n log n)', 'O(n²)', 'D', 'Bubble sort compares every pair in the worst case → O(n²).'),
('DSA', 1, 'Which data structure is used to implement a recursive call stack?', 'Queue', 'Stack', 'Heap', 'Graph', 'B', 'The call stack uses a stack (LIFO) for function calls.'),

-- DSA Level 2
('DSA', 2, 'What is the average time complexity of quicksort?', 'O(n²)', 'O(n)', 'O(n log n)', 'O(log n)', 'C', 'Quicksort partitions and recurses; average case is O(n log n).'),
('DSA', 2, 'What is a hash collision?', 'When two keys produce the same hash value', 'When a hash table is full', 'When a pointer is null', 'When a key is deleted', 'A', 'A collision occurs when two different keys map to the same bucket.'),
('DSA', 2, 'What is the height of a balanced binary tree with n nodes?', 'O(n)', 'O(n²)', 'O(log n)', 'O(1)', 'C', 'A balanced binary tree has height O(log n).'),

-- DSA Level 3
('DSA', 3, 'Dijkstra''s algorithm fails on graphs with which property?', 'Directed edges', 'Negative weight edges', 'Cycles', 'Disconnected components', 'B', 'Dijkstra does not handle negative weight edges correctly.'),
('DSA', 3, 'What is the time complexity of Floyd-Warshall algorithm?', 'O(n²)', 'O(n log n)', 'O(n³)', 'O(V+E)', 'C', 'Floyd-Warshall uses three nested loops → O(V³) = O(n³).'),

-- DBMS Level 1
('DBMS', 1, 'What does SQL stand for?', 'Structured Query Language', 'Simple Query Logic', 'Standard Query List', 'Sequential Queue Language', 'A', 'SQL = Structured Query Language.'),
('DBMS', 1, 'Which SQL command retrieves data?', 'INSERT', 'UPDATE', 'SELECT', 'DELETE', 'C', 'SELECT is used to query and retrieve data from a table.'),
('DBMS', 1, 'What is a PRIMARY KEY?', 'A foreign key', 'A unique identifier for each row', 'An index on all columns', 'A nullable column', 'B', 'A PRIMARY KEY uniquely identifies each row in a table.'),
('DBMS', 1, 'What does FOREIGN KEY ensure?', 'Uniqueness', 'Referential integrity', 'Non-null values', 'Auto-increment', 'B', 'A FOREIGN KEY enforces referential integrity between tables.'),

-- DBMS Level 2
('DBMS', 2, 'What is a database transaction?', 'A SQL SELECT statement', 'A unit of work that is atomic, consistent, isolated, durable', 'A database backup', 'An index creation', 'B', 'A transaction follows ACID properties.'),
('DBMS', 2, 'What is 3NF (Third Normal Form)?', 'Every column is indexed', 'No transitive dependency on the primary key', 'All tables are joined', 'No NULL values', 'B', '3NF eliminates transitive functional dependencies.'),
('DBMS', 2, 'What does an INNER JOIN return?', 'All rows from both tables', 'Only rows with matching values in both tables', 'Rows from left table only', 'Rows from right table only', 'B', 'INNER JOIN returns only the intersection — rows with matches in both tables.'),

-- DBMS Level 3
('DBMS', 3, 'What is a deadlock in DBMS?', 'A slow query', 'A circular wait where two transactions wait on each other', 'An index overflow', 'A table with no rows', 'B', 'Deadlock = two transactions each waiting for a resource held by the other.'),
('DBMS', 3, 'What does MVCC stand for?', 'Multi-Version Consistency Control', 'Multi-Version Concurrency Control', 'Master Value Cache Control', 'Managed Virtual Column Control', 'B', 'MVCC allows multiple versions of data to exist simultaneously for concurrency.');
