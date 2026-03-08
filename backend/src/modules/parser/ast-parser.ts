import * as ts from 'typescript';
import * as fs from 'fs';

export interface ParsedFile {
  filePath: string;
  classes: ClassInfo[];
  functions: FunctionInfo[];
  interfaces: InterfaceInfo[];
  imports: ImportInfo[];
  apiRoutes: ApiRoute[];          // Phase 2: HTTP 路由
  constructorDeps: ConstructorDep[]; // Phase 2: 构造器注入依赖
}

export interface ClassInfo {
  name: string;
  methods: string[];
  decorators: string[];
  controllerPrefix?: string;       // Phase 2: @Controller('/prefix')
}

export interface FunctionInfo {
  name: string;
  parameters: string[];
  isExported: boolean;
}

export interface InterfaceInfo {
  name: string;
  properties: string[];
}

export interface ImportInfo {
  from: string;
  imports: string[];
}

/** Phase 2: HTTP 路由信息 */
export interface ApiRoute {
  controller: string;   // Controller 类名
  handler: string;      // 方法名
  method: string;       // GET | POST | PUT | DELETE | PATCH
  path: string;         // 路由路径
}

/** Phase 2: 构造器注入依赖 */
export interface ConstructorDep {
  className: string;    // 拥有构造器的类
  depType: string;      // 注入的类型名（如 UserService）
}

const HTTP_DECORATORS = new Set(['Get', 'Post', 'Put', 'Delete', 'Patch', 'Head', 'Options']);

export class AstParser {
  parseFile(filePath: string): ParsedFile {
    const code = fs.readFileSync(filePath, 'utf-8');
    const sourceFile = ts.createSourceFile(
      filePath,
      code,
      ts.ScriptTarget.Latest,
      true,
    );

    const result: ParsedFile = {
      filePath,
      classes: [],
      functions: [],
      interfaces: [],
      imports: [],
      apiRoutes: [],
      constructorDeps: [],
    };

    this.visitNode(sourceFile, result);
    return result;
  }

  private visitNode(node: ts.Node, result: ParsedFile) {
    if (ts.isClassDeclaration(node) && node.name) {
      const decorators = this.getDecorators(node);
      const controllerPrefix = this.getDecoratorArg(node, 'Controller');

      const classInfo: ClassInfo = {
        name: node.name.text,
        methods: [],
        decorators,
        controllerPrefix,
      };

      node.members.forEach((member) => {
        if (ts.isMethodDeclaration(member) && member.name) {
          const methodName = (member.name as ts.Identifier).text;
          classInfo.methods.push(methodName);

          // Phase 2: 提取 HTTP 路由
          const memberDecorators = this.getDecorators(member as any);
          for (const dec of memberDecorators) {
            if (HTTP_DECORATORS.has(dec)) {
              const routePath = this.getDecoratorArg(member as any, dec) || '';
              const fullPath = [controllerPrefix || '', routePath]
                .filter(Boolean)
                .join('/');
              result.apiRoutes.push({
                controller: node.name!.text,
                handler: methodName,
                method: dec.toUpperCase(),
                path: '/' + fullPath.replace(/^\/+/, ''),
              });
            }
          }
        }

        // Phase 2: 提取构造器依赖
        if (ts.isConstructorDeclaration(member)) {
          member.parameters.forEach((param) => {
            if (param.type && ts.isTypeReferenceNode(param.type)) {
              const typeName = (param.type.typeName as ts.Identifier).text;
              result.constructorDeps.push({
                className: node.name!.text,
                depType: typeName,
              });
            }
          });
        }
      });

      result.classes.push(classInfo);
    }

    if (ts.isFunctionDeclaration(node) && node.name) {
      result.functions.push({
        name: node.name.text,
        parameters: node.parameters.map((p) => (p.name as ts.Identifier).text),
        isExported: !!(
          node.modifiers &&
          node.modifiers.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
        ),
      });
    }

    if (ts.isInterfaceDeclaration(node)) {
      result.interfaces.push({
        name: node.name.text,
        properties: node.members
          .filter(ts.isPropertySignature)
          .map((p) => (p.name as ts.Identifier).text),
      });
    }

    if (ts.isImportDeclaration(node)) {
      const from = (node.moduleSpecifier as ts.StringLiteral).text;
      const imports: string[] = [];
      if (node.importClause?.namedBindings) {
        const b = node.importClause.namedBindings;
        if (ts.isNamedImports(b)) {
          b.elements.forEach((el) => imports.push(el.name.text));
        }
      }
      result.imports.push({ from, imports });
    }

    ts.forEachChild(node, (child) => this.visitNode(child, result));
  }

  private getDecorators(node: ts.Node): string[] {
    const decorators: string[] = [];
    const rawDecorators =
      typeof ts.getDecorators === 'function'
        ? ts.getDecorators(node as ts.HasDecorators)
        : (node as any).decorators;

    if (!rawDecorators) return decorators;

    for (const d of rawDecorators) {
      if (ts.isCallExpression(d.expression)) {
        const expr = d.expression.expression;
        if (ts.isIdentifier(expr)) decorators.push(expr.text);
      } else if (ts.isIdentifier(d.expression)) {
        decorators.push(d.expression.text);
      }
    }
    return decorators;
  }

  /** 获取装饰器的第一个字符串参数，如 @Controller('/users') -> '/users' */
  private getDecoratorArg(node: ts.Node, decoratorName: string): string | undefined {
    const rawDecorators =
      typeof ts.getDecorators === 'function'
        ? ts.getDecorators(node as ts.HasDecorators)
        : (node as any).decorators;

    if (!rawDecorators) return undefined;

    for (const d of rawDecorators) {
      if (!ts.isCallExpression(d.expression)) continue;
      const expr = d.expression.expression;
      if (!ts.isIdentifier(expr) || expr.text !== decoratorName) continue;
      const args = d.expression.arguments;
      if (args.length > 0 && ts.isStringLiteral(args[0])) {
        return args[0].text;
      }
    }
    return undefined;
  }
}
